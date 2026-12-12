import crypto from "node:crypto";

const DEFAULT_MAX_INPUT_LENGTH = 200;
const DEFAULT_MAX_BODY_BYTES = 2048;
const DEFAULT_BURST_MAX = 5;
const DEFAULT_BURST_WINDOW_MS = 10_000;
const DEFAULT_MINUTE_MAX = 15;
const DEFAULT_MINUTE_WINDOW_MS = 60_000;
const DEFAULT_HOURLY_BUDGET_LIMIT = 500;
const DEFAULT_DAILY_BUDGET_LIMIT = 2000;
const DEFAULT_UPSTREAM_TIMEOUT_MS = 8_000;
const DEFAULT_REDIS_TIMEOUT_MS = 3_000;

const SLIDING_WINDOW_LUA = `
local burstKey = KEYS[1]
local minuteKey = KEYS[2]
local now = tonumber(ARGV[1])
local burstWindow = tonumber(ARGV[2])
local burstMax = tonumber(ARGV[3])
local minuteWindow = tonumber(ARGV[4])
local minuteMax = tonumber(ARGV[5])
local member = ARGV[6]

redis.call('ZREMRANGEBYSCORE', burstKey, 0, now - burstWindow)
redis.call('ZREMRANGEBYSCORE', minuteKey, 0, now - minuteWindow)

local burstCount = redis.call('ZCARD', burstKey)
if burstCount >= burstMax then
  local oldest = redis.call('ZRANGE', burstKey, 0, 0, 'WITHSCORES')
  local retryMs = burstWindow
  if oldest[2] then
    retryMs = math.max(1000, tonumber(oldest[2]) + burstWindow - now)
  end
  return {0, retryMs, 0, burstMax}
end

local minuteCount = redis.call('ZCARD', minuteKey)
if minuteCount >= minuteMax then
  local oldest = redis.call('ZRANGE', minuteKey, 0, 0, 'WITHSCORES')
  local retryMs = minuteWindow
  if oldest[2] then
    retryMs = math.max(1000, tonumber(oldest[2]) + minuteWindow - now)
  end
  return {0, retryMs, 0, minuteMax}
end

redis.call('ZADD', burstKey, now, member)
redis.call('PEXPIRE', burstKey, burstWindow)
redis.call('ZADD', minuteKey, now, member)
redis.call('PEXPIRE', minuteKey, minuteWindow)

local remaining = math.min(burstMax - burstCount - 1, minuteMax - minuteCount - 1)
return {1, 0, remaining, minuteMax}
`;

const GLOBAL_BUDGET_LUA = `
local hourlyKey = KEYS[1]
local dailyKey = KEYS[2]
local hourlyLimit = tonumber(ARGV[1])
local dailyLimit = tonumber(ARGV[2])
local hourlyTtlSec = tonumber(ARGV[3])
local dailyTtlSec = tonumber(ARGV[4])

local hourlyCount = tonumber(redis.call('GET', hourlyKey) or '0')
if hourlyCount >= hourlyLimit then
  return {0, hourlyTtlSec, hourlyCount, hourlyLimit}
end

local dailyCount = tonumber(redis.call('GET', dailyKey) or '0')
if dailyCount >= dailyLimit then
  return {0, dailyTtlSec, dailyCount, dailyLimit}
end

local newHourly = redis.call('INCR', hourlyKey)
if newHourly == 1 then
  redis.call('EXPIRE', hourlyKey, hourlyTtlSec + 60)
end

local newDaily = redis.call('INCR', dailyKey)
if newDaily == 1 then
  redis.call('EXPIRE', dailyKey, dailyTtlSec + 60)
end

return {1, 0, newHourly, hourlyLimit}
`;

export class TimeoutError extends Error {
  constructor(message = "Upstream request timed out") {
    super(message);
    this.name = "TimeoutError";
  }
}

function parsePositiveInt(raw, fallback) {
  if (raw === undefined || raw === null || raw === "") return fallback;
  const parsed = Number.parseInt(String(raw), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizeOrigin(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "null") return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function normalizeVercelHostOrigin(host) {
  if (typeof host !== "string" || !host.trim()) return null;
  const cleaned = host.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  if (!cleaned) return null;
  return normalizeOrigin(`https://${cleaned}`);
}

function isLocalHostHeader(host) {
  if (typeof host !== "string") return false;
  const trimmed = host.trim().toLowerCase();
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(trimmed);
}

function isProductionRuntime(env = process.env) {
  return (
    env.VERCEL_ENV === "production" ||
    (env.VERCEL === "1" && env.NODE_ENV === "production")
  );
}

export function getAllowedOrigins(req, env = process.env) {
  const allowed = new Set();

  if (env.ALLOWED_ORIGINS) {
    for (const entry of env.ALLOWED_ORIGINS.split(",")) {
      const normalized = normalizeOrigin(entry);
      if (normalized) allowed.add(normalized);
    }
  }

  for (const vercelHost of [
    env.VERCEL_PROJECT_PRODUCTION_URL,
    env.VERCEL_URL,
    env.VERCEL_BRANCH_URL,
  ]) {
    const normalized = normalizeVercelHostOrigin(vercelHost);
    if (normalized) allowed.add(normalized);
  }

  // Allow local same-origin development/testing when no deployment allowlist is configured.
  if (allowed.size === 0 && !isProductionRuntime(env)) {
    const host = getHeader(req, "host");
    if (isLocalHostHeader(host)) {
      const httpOrigin = normalizeOrigin(`http://${host}`);
      const httpsOrigin = normalizeOrigin(`https://${host}`);
      if (httpOrigin) allowed.add(httpOrigin);
      if (httpsOrigin) allowed.add(httpsOrigin);
    }
  }

  return allowed;
}

function getHeader(req, name) {
  if (!req || !req.headers) return "";
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] || "";
  return typeof val === "string" ? val : "";
}

export function extractRequestOrigin(req) {
  const originHeader = getHeader(req, "origin");
  if (originHeader) {
    return normalizeOrigin(originHeader);
  }
  const refererHeader = getHeader(req, "referer");
  if (refererHeader) {
    return normalizeOrigin(refererHeader);
  }
  return null;
}

export function extractClientIp(req) {
  const candidates = [
    getHeader(req, "x-vercel-forwarded-for"),
    getHeader(req, "x-real-ip"),
    getHeader(req, "x-forwarded-for"),
    req?.socket?.remoteAddress || "",
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const first = String(raw).split(",")[0].trim();
    if (!first) continue;
    return first.replace(/^::ffff:/i, "");
  }

  return "unknown";
}

function getBudgetBuckets(nowMs) {
  const date = new Date(nowMs);
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");

  const nextHourMs = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours() + 1,
    0,
    0,
    0,
  );
  const nextDayMs = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + 1,
    0,
    0,
    0,
    0,
  );

  return {
    hourlyBucket: `${yyyy}${mm}${dd}${hh}`,
    dailyBucket: `${yyyy}${mm}${dd}`,
    hourlyTtlSec: Math.max(1, Math.ceil((nextHourMs - nowMs) / 1000)),
    dailyTtlSec: Math.max(1, Math.ceil((nextDayMs - nowMs) / 1000)),
  };
}

export function createInMemoryStore() {
  const rateWindows = new Map();
  const budgetCounters = new Map();

  function pruneWindow(key, cutoff) {
    const timestamps = rateWindows.get(key);
    if (!timestamps) return [];
    const kept = timestamps.filter((ts) => ts > cutoff);
    if (kept.length === 0) {
      rateWindows.delete(key);
    } else {
      rateWindows.set(key, kept);
    }
    return kept;
  }

  return {
    type: "memory",
    async checkRateLimit({
      ip,
      nowMs,
      burstMax,
      burstWindowMs,
      minuteMax,
      minuteWindowMs,
    }) {
      const burstKey = `burst:${ip}`;
      const minuteKey = `minute:${ip}`;

      const burstTs = pruneWindow(burstKey, nowMs - burstWindowMs);
      const minuteTs = pruneWindow(minuteKey, nowMs - minuteWindowMs);

      if (burstTs.length >= burstMax) {
        const retryMs = Math.max(1000, burstTs[0] + burstWindowMs - nowMs);
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil(retryMs / 1000)),
          remaining: 0,
          limit: burstMax,
        };
      }

      if (minuteTs.length >= minuteMax) {
        const retryMs = Math.max(1000, minuteTs[0] + minuteWindowMs - nowMs);
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil(retryMs / 1000)),
          remaining: 0,
          limit: minuteMax,
        };
      }

      burstTs.push(nowMs);
      minuteTs.push(nowMs);
      rateWindows.set(burstKey, burstTs);
      rateWindows.set(minuteKey, minuteTs);

      return {
        allowed: true,
        retryAfterSec: 0,
        remaining: Math.min(
          burstMax - burstTs.length,
          minuteMax - minuteTs.length,
        ),
        limit: minuteMax,
      };
    },

    async checkGlobalBudget({ nowMs, hourlyLimit, dailyLimit }) {
      const { hourlyBucket, dailyBucket, hourlyTtlSec, dailyTtlSec } =
        getBudgetBuckets(nowMs);
      const hourlyKey = `hourly:${hourlyBucket}`;
      const dailyKey = `daily:${dailyBucket}`;

      // Prune stale buckets
      for (const key of budgetCounters.keys()) {
        if (key !== hourlyKey && key !== dailyKey) {
          budgetCounters.delete(key);
        }
      }

      const hourlyCount = budgetCounters.get(hourlyKey) || 0;
      if (hourlyCount >= hourlyLimit) {
        return { allowed: false, retryAfterSec: hourlyTtlSec };
      }

      const dailyCount = budgetCounters.get(dailyKey) || 0;
      if (dailyCount >= dailyLimit) {
        return { allowed: false, retryAfterSec: dailyTtlSec };
      }

      budgetCounters.set(hourlyKey, hourlyCount + 1);
      budgetCounters.set(dailyKey, dailyCount + 1);
      return { allowed: true, retryAfterSec: 0 };
    },

    reset() {
      rateWindows.clear();
      budgetCounters.clear();
    },
  };
}

export function createRedisRestStore({
  url,
  token,
  timeoutMs = DEFAULT_REDIS_TIMEOUT_MS,
  fetchImpl = globalThis.fetch,
}) {
  const endpoint = url.replace(/\/+$/, "");

  async function sendCommand(commandArgs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(commandArgs),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Redis REST error: HTTP ${response.status}`);
      }

      const payload = await response.json();
      if (payload && payload.error) {
        throw new Error(`Redis command failed: ${payload.error}`);
      }
      return payload?.result;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    type: "redis",
    async checkRateLimit({
      ip,
      nowMs,
      burstMax,
      burstWindowMs,
      minuteMax,
      minuteWindowMs,
    }) {
      const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 32);
      const burstKey = `dgames:rl:burst:${ipHash}`;
      const minuteKey = `dgames:rl:minute:${ipHash}`;
      const member = `${nowMs}:${crypto.randomBytes(6).toString("hex")}`;

      const result = await sendCommand([
        "EVAL",
        SLIDING_WINDOW_LUA,
        "2",
        burstKey,
        minuteKey,
        String(nowMs),
        String(burstWindowMs),
        String(burstMax),
        String(minuteWindowMs),
        String(minuteMax),
        member,
      ]);

      if (!Array.isArray(result) || result.length < 4) {
        throw new Error("Unexpected Redis rate-limit response");
      }

      const [allowedFlag, retryMs, remaining, limit] = result.map(Number);
      return {
        allowed: allowedFlag === 1,
        retryAfterSec:
          allowedFlag === 1 ? 0 : Math.max(1, Math.ceil(retryMs / 1000)),
        remaining: Math.max(0, remaining),
        limit,
      };
    },

    async checkGlobalBudget({ nowMs, hourlyLimit, dailyLimit }) {
      const { hourlyBucket, dailyBucket, hourlyTtlSec, dailyTtlSec } =
        getBudgetBuckets(nowMs);
      const hourlyKey = `dgames:budget:hourly:${hourlyBucket}`;
      const dailyKey = `dgames:budget:daily:${dailyBucket}`;

      const result = await sendCommand([
        "EVAL",
        GLOBAL_BUDGET_LUA,
        "2",
        hourlyKey,
        dailyKey,
        String(hourlyLimit),
        String(dailyLimit),
        String(hourlyTtlSec),
        String(dailyTtlSec),
      ]);

      if (!Array.isArray(result) || result.length < 2) {
        throw new Error("Unexpected Redis budget response");
      }

      const [allowedFlag, retryAfterSec] = result.map(Number);
      return {
        allowed: allowedFlag === 1,
        retryAfterSec: allowedFlag === 1 ? 0 : Math.max(1, retryAfterSec),
      };
    },
  };
}

const defaultMemoryStore = createInMemoryStore();
let warnedAboutMemoryStore = false;

export function resetInMemoryStore() {
  defaultMemoryStore.reset();
}

function resolveStore(env = process.env, customStore) {
  if (customStore) return customStore;

  const redisUrl = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const redisToken = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    return createRedisRestStore({
      url: redisUrl,
      token: redisToken,
      timeoutMs: parsePositiveInt(
        env.REDIS_TIMEOUT_MS,
        DEFAULT_REDIS_TIMEOUT_MS,
      ),
    });
  }

  if (
    isProductionRuntime(env) &&
    env.ALLOW_IN_MEMORY_RATE_LIMIT !== "true"
  ) {
    return null;
  }

  if (!warnedAboutMemoryStore) {
    warnedAboutMemoryStore = true;
    console.warn(
      "[api/guard] Distributed Redis store not configured; using in-memory fallback for non-production runtime.",
    );
  }
  return defaultMemoryStore;
}

function sendJsonError(res, status, message) {
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json({ error: message });
  return { ok: false, status };
}

export async function guardRequest(req, res, options = {}) {
  const {
    fieldName,
    env = process.env,
    store: customStore,
    nowMs = Date.now(),
  } = options;

  res.setHeader("Cache-Control", "no-store");

  // 1. Method enforcement
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJsonError(res, 405, "Method not allowed.");
  }

  // 2. Origin / Referer enforcement
  const allowedOrigins = getAllowedOrigins(req, env);
  const requestOrigin = extractRequestOrigin(req);
  if (!requestOrigin || !allowedOrigins.has(requestOrigin)) {
    return sendJsonError(res, 403, "Forbidden origin.");
  }

  // 3. Content-Type enforcement
  const contentType = getHeader(req, "content-type");
  const mediaType = contentType.split(";")[0].trim().toLowerCase();
  if (mediaType !== "application/json") {
    return sendJsonError(res, 415, "Content-Type must be application/json.");
  }

  // 4. Payload size & field validation
  const maxBodyBytes = parsePositiveInt(
    env.API_MAX_BODY_BYTES,
    DEFAULT_MAX_BODY_BYTES,
  );
  const maxInputLength = parsePositiveInt(
    env.API_MAX_INPUT_LENGTH,
    DEFAULT_MAX_INPUT_LENGTH,
  );

  const contentLengthRaw = getHeader(req, "content-length");
  if (contentLengthRaw) {
    const contentLength = Number.parseInt(contentLengthRaw, 10);
    if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
      return sendJsonError(res, 413, "Payload too large.");
    }
  }

  let body = req.body;
  if (typeof body === "string") {
    if (Buffer.byteLength(body, "utf8") > maxBodyBytes) {
      return sendJsonError(res, 413, "Payload too large.");
    }
    try {
      body = JSON.parse(body);
    } catch {
      return sendJsonError(res, 400, "Invalid JSON body.");
    }
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return sendJsonError(res, 400, "Request body must be a JSON object.");
  }

  const rawField = body[fieldName];
  if (rawField === undefined || rawField === null) {
    return sendJsonError(res, 400, `Missing required field: ${fieldName}.`);
  }

  if (typeof rawField !== "string") {
    return sendJsonError(res, 400, `Field "${fieldName}" must be a string.`);
  }

  let serializedBytes = 0;
  try {
    serializedBytes = Buffer.byteLength(JSON.stringify(body), "utf8");
  } catch {
    return sendJsonError(res, 400, "Invalid JSON body.");
  }
  if (serializedBytes > maxBodyBytes) {
    return sendJsonError(res, 413, "Payload too large.");
  }

  const trimmed = rawField.trim();
  if (trimmed.length === 0) {
    return sendJsonError(
      res,
      400,
      `Field "${fieldName}" must be a non-empty string.`,
    );
  }

  if (trimmed.length > maxInputLength) {
    return sendJsonError(
      res,
      413,
      `Field "${fieldName}" must be at most ${maxInputLength} characters.`,
    );
  }

  // 5. Distributed sliding-window rate limit & global budget circuit breaker
  const store = resolveStore(env, customStore);
  if (!store) {
    console.error(
      "[api/guard] Distributed rate-limit store is not configured in production.",
    );
    return sendJsonError(
      res,
      503,
      "Service temporarily unavailable. Please try again later.",
    );
  }

  const clientIp = extractClientIp(req);
  const burstMax = parsePositiveInt(
    env.RATE_LIMIT_BURST_MAX,
    DEFAULT_BURST_MAX,
  );
  const burstWindowMs = parsePositiveInt(
    env.RATE_LIMIT_BURST_WINDOW_MS,
    DEFAULT_BURST_WINDOW_MS,
  );
  const minuteMax = parsePositiveInt(
    env.RATE_LIMIT_MINUTE_MAX,
    DEFAULT_MINUTE_MAX,
  );
  const minuteWindowMs = parsePositiveInt(
    env.RATE_LIMIT_MINUTE_WINDOW_MS,
    DEFAULT_MINUTE_WINDOW_MS,
  );
  const hourlyLimit = parsePositiveInt(
    env.API_HOURLY_BUDGET_LIMIT,
    DEFAULT_HOURLY_BUDGET_LIMIT,
  );
  const dailyLimit = parsePositiveInt(
    env.API_DAILY_BUDGET_LIMIT,
    DEFAULT_DAILY_BUDGET_LIMIT,
  );

  try {
    const rateResult = await store.checkRateLimit({
      ip: clientIp,
      nowMs,
      burstMax,
      burstWindowMs,
      minuteMax,
      minuteWindowMs,
    });

    res.setHeader("X-RateLimit-Limit", String(rateResult.limit));
    res.setHeader("X-RateLimit-Remaining", String(rateResult.remaining));

    if (!rateResult.allowed) {
      res.setHeader("Retry-After", String(rateResult.retryAfterSec));
      return sendJsonError(
        res,
        429,
        "Too many requests. Please wait a moment and try again.",
      );
    }

    const budgetResult = await store.checkGlobalBudget({
      nowMs,
      hourlyLimit,
      dailyLimit,
    });

    if (!budgetResult.allowed) {
      res.setHeader("Retry-After", String(budgetResult.retryAfterSec));
      return sendJsonError(
        res,
        503,
        "Service temporarily unavailable due to high demand. Please try again later.",
      );
    }
  } catch (err) {
    console.error("[api/guard] Rate-limit store error:", err?.name || "Error");
    return sendJsonError(
      res,
      503,
      "Service temporarily unavailable. Please try again later.",
    );
  }

  return {
    ok: true,
    value: trimmed,
    clientIp,
    timeoutMs: parsePositiveInt(
      env.TYPESAFE_TIMEOUT_MS,
      DEFAULT_UPSTREAM_TIMEOUT_MS,
    ),
  };
}

export async function executeWithTimeout(taskFn, timeoutMs = DEFAULT_UPSTREAM_TIMEOUT_MS) {
  const controller = new AbortController();
  let timer;

  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new TimeoutError());
    }, timeoutMs);
  });

  try {
    return await Promise.race([
      Promise.resolve().then(() => taskFn(controller.signal)),
      timeoutPromise,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function handleUpstreamError(res, endpoint, err) {
  const isTimeout =
    err instanceof TimeoutError ||
    err?.name === "TimeoutError" ||
    err?.name === "APITimeoutError" ||
    err?.name === "AbortError";

  console.error(
    `[api/${endpoint}] Upstream call failed:`,
    err?.name || "Error",
  );

  res.setHeader("Cache-Control", "no-store");
  if (isTimeout) {
    return res
      .status(504)
      .json({ error: "Upstream request timed out. Please try again." });
  }
  return res
    .status(502)
    .json({ error: "Unable to process request right now. Please try again." });
}

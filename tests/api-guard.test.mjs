import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

import evaluateHandler from "../api/evaluate.js";
import physicsHandler from "../api/physics.js";
import {
  guardRequest,
  createRedisRestStore,
  resetInMemoryStore,
} from "../api/_lib/guard.js";

function createApiServer() {
  return http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", async () => {
      const rawBody = Buffer.concat(chunks).toString("utf8");
      const contentType = (req.headers["content-type"] || "")
        .split(";")[0]
        .trim()
        .toLowerCase();

      if (contentType === "application/json" && rawBody.length > 0) {
        try {
          req.body = JSON.parse(rawBody);
        } catch {
          req.body = rawBody;
        }
      } else {
        req.body = rawBody || undefined;
      }

      // Express/Vercel-style response helpers
      res.status = (code) => {
        res.statusCode = code;
        return res;
      };
      res.json = (obj) => {
        if (!res.headersSent) {
          res.setHeader("Content-Type", "application/json");
        }
        res.end(JSON.stringify(obj));
        return res;
      };

      const urlPath = (req.url || "").split("?")[0];
      try {
        if (urlPath === "/api/evaluate") {
          await evaluateHandler(req, res);
        } else if (urlPath === "/api/physics") {
          await physicsHandler(req, res);
        } else {
          res.status(404).json({ error: "Not found" });
        }
      } catch (err) {
        res.status(500).json({ error: "Unhandled server error" });
      }
    });
  });
}

async function postJson(port, path, body, headers = {}) {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: payload,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return {
    status: res.status,
    headers: res.headers,
    json,
  };
}

describe("Shared API guard and handlers", () => {
  const originalFetch = globalThis.fetch;
  const savedEnv = { ...process.env };
  let server;
  let apiPort;
  let upstreamCalls;
  let upstreamBehavior;

  beforeEach(async () => {
    resetInMemoryStore();
    upstreamCalls = [];
    upstreamBehavior = "ok";

    process.env.TYPESAFE_API_KEY = "test-secret-api-key-value";
    delete process.env.ALLOWED_ORIGINS;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.VERCEL_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_BRANCH_URL;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.RATE_LIMIT_BURST_MAX;
    delete process.env.RATE_LIMIT_BURST_WINDOW_MS;
    delete process.env.RATE_LIMIT_MINUTE_MAX;
    delete process.env.RATE_LIMIT_MINUTE_WINDOW_MS;
    delete process.env.API_HOURLY_BUDGET_LIMIT;
    delete process.env.API_DAILY_BUDGET_LIMIT;
    delete process.env.TYPESAFE_TIMEOUT_MS;

    // Intercept outbound @typesafe-ai/sdk requests while letting localhost requests pass through
    globalThis.fetch = async (url, init) => {
      const urlStr = typeof url === "string" ? url : url.toString();
      if (urlStr.startsWith("http://127.0.0.1:") || urlStr.startsWith("http://localhost:")) {
        return originalFetch(url, init);
      }

      const parsedBody = init?.body ? JSON.parse(init.body) : null;
      upstreamCalls.push({ url: urlStr, body: parsedBody });

      if (upstreamBehavior === "timeout") {
        return new Promise((_, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const abortErr = new Error("Aborted");
            abortErr.name = "AbortError";
            reject(abortErr);
          });
        });
      }

      if (upstreamBehavior === "error") {
        return new Response(
          JSON.stringify({
            error: "Upstream secret failure for TYPESAFE_API_KEY=test-secret-api-key-value",
          }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }

      const questions = parsedBody?.questions || {};
      const answers = {};
      for (const key of Object.keys(questions)) {
        answers[key] = { score: 1.5, choice: "mock" };
      }

      return new Response(
        JSON.stringify({
          model: "mock-model",
          answers,
          usage: { input_tokens: 10, output_tokens: 5 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    server = createApiServer();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    apiPort = server.address().port;
  });

  afterEach(async () => {
    globalThis.fetch = originalFetch;
    for (const key of Object.keys(process.env)) {
      if (!(key in savedEnv)) delete process.env[key];
    }
    Object.assign(process.env, savedEnv);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("allows legitimate same-origin requests to /api/evaluate and /api/physics with expected schemas", async () => {
    const origin = `http://127.0.0.1:${apiPort}`;

    const rEval = await postJson(
      apiPort,
      "/api/evaluate",
      { concept: "  starlight  " },
      { Origin: origin },
    );
    assert.equal(rEval.status, 200);
    assert.deepEqual(rEval.json, {
      ethereal: 1.5,
      chaos: 1.5,
      creation: 1.5,
    });
    assert.equal(upstreamCalls[0].body.state.concept_to_evaluate, "starlight");

    const rPhys = await postJson(
      apiPort,
      "/api/physics",
      { label: "  rubber duck  " },
      { Origin: origin },
    );
    assert.equal(rPhys.status, 200);
    assert.deepEqual(rPhys.json, {
      mass: 1.5,
      bounciness: 1.5,
      friction: 1.5,
    });
    assert.equal(upstreamCalls[1].body.state.object_description, "rubber duck");
  });

  it("rejects untrusted Origin and missing Origin/Referer with HTTP 403 and zero upstream calls", async () => {
    // 25 rapid cross-origin requests (proof harness check)
    for (let i = 0; i < 25; i++) {
      const r1 = await postJson(
        apiPort,
        "/api/evaluate",
        { concept: `burst-test-${i}` },
        { Origin: "https://untrusted.example" },
      );
      assert.equal(r1.status, 403);
    }

    // Missing both Origin and Referer
    const rMissing = await postJson(apiPort, "/api/physics", { label: "rock" });
    assert.equal(rMissing.status, 403);

    assert.equal(upstreamCalls.length, 0);
  });

  it("allows same-origin Referer fallback when Origin header is absent", async () => {
    const r = await postJson(
      apiPort,
      "/api/evaluate",
      { concept: "fire" },
      { Referer: `http://127.0.0.1:${apiPort}/semantic-alchemist/` },
    );
    assert.equal(r.status, 200);
    assert.equal(upstreamCalls.length, 1);
  });

  it("rejects non-POST methods with 405 and non-JSON Content-Type with 415", async () => {
    const origin = `http://127.0.0.1:${apiPort}`;

    const rGet = await originalFetch(`http://127.0.0.1:${apiPort}/api/evaluate`, {
      method: "GET",
      headers: { Origin: origin },
    });
    assert.equal(rGet.status, 405);
    assert.equal(rGet.headers.get("allow"), "POST");

    const rText = await originalFetch(`http://127.0.0.1:${apiPort}/api/physics`, {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "text/plain",
      },
      body: JSON.stringify({ label: "iron" }),
    });
    assert.equal(rText.status, 415);
    assert.equal(upstreamCalls.length, 0);
  });

  it("rejects oversized strings and non-string payloads with HTTP 400 or 413 and zero upstream calls", async () => {
    const origin = `http://127.0.0.1:${apiPort}`;

    const rEvalBig = await postJson(
      apiPort,
      "/api/evaluate",
      { concept: "A".repeat(100000) },
      { Origin: origin },
    );
    assert.equal(rEvalBig.status, 413);

    const rPhysBig = await postJson(
      apiPort,
      "/api/physics",
      { label: "A".repeat(100000) },
      { Origin: origin },
    );
    assert.equal(rPhysBig.status, 413);

    const rEval201 = await postJson(
      apiPort,
      "/api/evaluate",
      { concept: "B".repeat(201) },
      { Origin: origin },
    );
    assert.equal(rEval201.status, 413);

    const rEvalObj = await postJson(
      apiPort,
      "/api/evaluate",
      { concept: { nested: [1, 2, 3], marker: "non-string-input" } },
      { Origin: origin },
    );
    assert.equal(rEvalObj.status, 400);

    const rPhysObj = await postJson(
      apiPort,
      "/api/physics",
      { label: { nested: [1, 2, 3], marker: "non-string-input" } },
      { Origin: origin },
    );
    assert.equal(rPhysObj.status, 400);

    const rEmpty = await postJson(
      apiPort,
      "/api/evaluate",
      { concept: "    " },
      { Origin: origin },
    );
    assert.equal(rEmpty.status, 400);

    assert.equal(upstreamCalls.length, 0);
  });

  it("enforces burst rate limit on 25 rapid same-origin POST requests with HTTP 429 and Retry-After", async () => {
    const origin = `http://127.0.0.1:${apiPort}`;
    const statuses = [];
    let sawRetryAfter = false;

    for (let i = 0; i < 25; i++) {
      const r = await postJson(
        apiPort,
        "/api/evaluate",
        { concept: `valid-concept-${i}` },
        { Origin: origin, "X-Forwarded-For": "203.0.113.10" },
      );
      statuses.push(r.status);
      if (r.status === 429) {
        const retryAfter = Number.parseInt(r.headers.get("retry-after") || "0", 10);
        assert.ok(retryAfter >= 1, "Expected Retry-After >= 1 on 429");
        sawRetryAfter = true;
      }
    }

    const okCount = statuses.filter((s) => s === 200).length;
    const limitedCount = statuses.filter((s) => s === 429).length;

    assert.equal(okCount, 5);
    assert.equal(limitedCount, 20);
    assert.equal(sawRetryAfter, true);
    assert.equal(upstreamCalls.length, 5);
  });

  it("enforces global budget circuit breaker across distinct IPs with HTTP 503", async () => {
    process.env.API_HOURLY_BUDGET_LIMIT = "3";
    const origin = `http://127.0.0.1:${apiPort}`;

    for (let i = 1; i <= 3; i++) {
      const r = await postJson(
        apiPort,
        "/api/physics",
        { label: `item-${i}` },
        { Origin: origin, "X-Forwarded-For": `198.51.100.${i}` },
      );
      assert.equal(r.status, 200);
    }

    const blocked = await postJson(
      apiPort,
      "/api/physics",
      { label: "item-4" },
      { Origin: origin, "X-Forwarded-For": "198.51.100.99" },
    );
    assert.equal(blocked.status, 503);
    assert.ok(Number.parseInt(blocked.headers.get("retry-after") || "0", 10) >= 1);
    assert.equal(upstreamCalls.length, 3);
  });

  it("enforces explicit timeout and sanitizes upstream errors without leaking secrets", async () => {
    const origin = `http://127.0.0.1:${apiPort}`;

    // Timeout test
    process.env.TYPESAFE_TIMEOUT_MS = "120";
    upstreamBehavior = "timeout";
    const rTimeout = await postJson(
      apiPort,
      "/api/evaluate",
      { concept: "slow crystal" },
      { Origin: origin, "X-Forwarded-For": "203.0.113.50" },
    );
    assert.equal(rTimeout.status, 504);
    assert.ok(rTimeout.json?.error);
    assert.ok(!JSON.stringify(rTimeout.json).includes("test-secret-api-key-value"));

    // Upstream error sanitization test
    process.env.TYPESAFE_TIMEOUT_MS = "5000";
    upstreamBehavior = "error";
    const rErr = await postJson(
      apiPort,
      "/api/physics",
      { label: "broken anvil" },
      { Origin: origin, "X-Forwarded-For": "203.0.113.51" },
    );
    assert.equal(rErr.status, 502);
    const errText = JSON.stringify(rErr.json);
    assert.ok(!errText.includes("test-secret-api-key-value"));
    assert.ok(!errText.includes("TYPESAFE_API_KEY"));

    // Missing API key sanitization test
    delete process.env.TYPESAFE_API_KEY;
    const rNoKey = await postJson(
      apiPort,
      "/api/evaluate",
      { concept: "cloud" },
      { Origin: origin, "X-Forwarded-For": "203.0.113.52" },
    );
    assert.equal(rNoKey.status, 503);
    assert.ok(!JSON.stringify(rNoKey.json).includes("TYPESAFE_API_KEY"));
  });

  it("uses distributed Redis REST store (Vercel KV / Upstash) and fails closed in Vercel production when unconfigured", async () => {
    const redisCommands = [];
    const mockRedis = http.createServer((req, res) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        assert.equal(req.headers.authorization, "Bearer mock-kv-token");
        const cmd = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        redisCommands.push(cmd);

        const isBudget = cmd[3]?.startsWith("dgames:budget:");
        if (isBudget) {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ result: [1, 0, 1, 500] }));
          return;
        }

        // Allow first 2 requests, block 3rd
        const rlCount = redisCommands.filter((c) => c[3]?.startsWith("dgames:rl:")).length;
        res.writeHead(200, { "Content-Type": "application/json" });
        if (rlCount <= 2) {
          res.end(JSON.stringify({ result: [1, 0, 2 - rlCount, 15] }));
        } else {
          res.end(JSON.stringify({ result: [0, 4500, 0, 5] }));
        }
      });
    });

    await new Promise((resolve) => mockRedis.listen(0, "127.0.0.1", resolve));
    const redisPort = mockRedis.address().port;

    try {
      const store = createRedisRestStore({
        url: `http://127.0.0.1:${redisPort}`,
        token: "mock-kv-token",
        fetchImpl: originalFetch,
      });

      const makeReqRes = () => {
        const headers = {};
        const req = {
          method: "POST",
          headers: {
            origin: "https://d-games.vercel.app",
            "content-type": "application/json",
            "x-real-ip": "198.51.100.42",
          },
          body: { concept: "phoenix" },
        };
        const res = {
          statusCode: 200,
          headers,
          body: null,
          setHeader(k, v) {
            headers[k.toLowerCase()] = v;
          },
          status(code) {
            this.statusCode = code;
            return this;
          },
          json(obj) {
            this.body = obj;
            return this;
          },
        };
        return { req, res };
      };

      const prodEnv = {
        VERCEL: "1",
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "d-games.vercel.app",
      };

      const call1 = makeReqRes();
      const g1 = await guardRequest(call1.req, call1.res, {
        fieldName: "concept",
        env: prodEnv,
        store,
      });
      assert.equal(g1.ok, true);

      const call2 = makeReqRes();
      const g2 = await guardRequest(call2.req, call2.res, {
        fieldName: "concept",
        env: prodEnv,
        store,
      });
      assert.equal(g2.ok, true);

      const call3 = makeReqRes();
      const g3 = await guardRequest(call3.req, call3.res, {
        fieldName: "concept",
        env: prodEnv,
        store,
      });
      assert.equal(g3.ok, false);
      assert.equal(call3.res.statusCode, 429);
      assert.equal(call3.res.headers["retry-after"], "5");

      // Fail closed in Vercel production when Redis env vars are missing
      const callNoRedis = makeReqRes();
      const gNoRedis = await guardRequest(callNoRedis.req, callNoRedis.res, {
        fieldName: "concept",
        env: prodEnv,
      });
      assert.equal(gNoRedis.ok, false);
      assert.equal(callNoRedis.res.statusCode, 503);
    } finally {
      await new Promise((resolve) => mockRedis.close(resolve));
    }
  });
});

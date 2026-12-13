import { TypeSafeClient, score } from "@typesafe-ai/sdk";

const MAX_CACHE_ENTRIES = 256;
const MAX_INPUT_LENGTH = 200;
const DEFAULT_TIMEOUT_MS = 8000;

let cachedClient = null;
let cachedApiKey = null;
let clientFactory = (apiKey) => new TypeSafeClient({ apiKey });
let upstreamTimeoutMs = DEFAULT_TIMEOUT_MS;

const responseCache = new Map();
const inFlightRequests = new Map();

function getClient(apiKey) {
    if (!cachedClient || cachedApiKey !== apiKey) {
        cachedClient = clientFactory(apiKey);
        cachedApiKey = apiKey;
    }
    return cachedClient;
}

function getCachedResponse(key) {
    if (!responseCache.has(key)) {
        return undefined;
    }
    const value = responseCache.get(key);
    responseCache.delete(key);
    responseCache.set(key, value);
    return value;
}

function setCachedResponse(key, value) {
    if (responseCache.has(key)) {
        responseCache.delete(key);
    } else if (responseCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = responseCache.keys().next().value;
        responseCache.delete(oldestKey);
    }
    responseCache.set(key, value);
}

function withTimeout(promise, timeoutMs) {
    let timerId;
    const timeoutPromise = new Promise((_, reject) => {
        timerId = setTimeout(() => {
            const err = new Error("Upstream request timed out");
            err.code = "UPSTREAM_TIMEOUT";
            reject(err);
        }, timeoutMs);
    });
    return Promise.race([promise, timeoutPromise]).finally(() => {
        clearTimeout(timerId);
    });
}

export const __testing = {
    MAX_CACHE_ENTRIES,
    MAX_INPUT_LENGTH,
    DEFAULT_TIMEOUT_MS,
    setClientFactory(factory) {
        clientFactory = factory || ((apiKey) => new TypeSafeClient({ apiKey }));
        cachedClient = null;
        cachedApiKey = null;
    },
    setTimeoutMs(ms) {
        upstreamTimeoutMs = typeof ms === "number" ? ms : DEFAULT_TIMEOUT_MS;
    },
    resetState() {
        cachedClient = null;
        cachedApiKey = null;
        clientFactory = (apiKey) => new TypeSafeClient({ apiKey });
        upstreamTimeoutMs = DEFAULT_TIMEOUT_MS;
        responseCache.clear();
        inFlightRequests.clear();
    },
    getStats() {
        return {
            cacheSize: responseCache.size,
            inFlightSize: inFlightRequests.size
        };
    }
};

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).end();

    const rawLabel = req.body && typeof req.body === 'object' ? req.body.label : undefined;
    if (typeof rawLabel !== 'string') {
        return res.status(400).json({ error: "No label provided" });
    }

    const label = rawLabel.trim();
    if (!label) return res.status(400).json({ error: "No label provided" });
    if (label.length > MAX_INPUT_LENGTH) {
        return res.status(400).json({ error: `Label must be ${MAX_INPUT_LENGTH} characters or fewer` });
    }

    // Ensure TYPESAFE_API_KEY is available (using the one the user provided or env var)
    const apiKey = process.env.TYPESAFE_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "Missing TYPESAFE_API_KEY" });

    const cacheKey = label.toLowerCase();
    const cached = getCachedResponse(cacheKey);
    if (cached) {
        return res.status(200).json({ ...cached });
    }

    let pending = inFlightRequests.get(cacheKey);
    if (!pending) {
        const client = getClient(apiKey);
        const requestPromise = withTimeout(
            client.systemOne({
                state: {
                    object_description: label
                },
                questions: {
                    mass: score("Based on the description, what is the relative mass/weight of this object?", [
                        "Weightless or extremely light (air, feathers, photons)",
                        "Light (wood, plastic, a normal box)",
                        "Heavy (solid iron, boulder, dense materials)",
                        "Astronomically heavy (a dying star, a black hole, an entire planet)"
                    ]),
                    bounciness: score("How elastic or bouncy is this object?", [
                        "Completely inelastic (lead, wet clay, rock)",
                        "Slightly elastic (wood, normal plastic)",
                        "Very bouncy (rubber, a tennis ball)",
                        "Hyper bouncy (flubber, a perfect spring, magic trampoline)"
                    ]),
                    friction: score("How much friction does the surface of this object have?", [
                        "Zero friction (wet ice, oiled teflon, magical slip)",
                        "Low friction (polished wood, smooth metal)",
                        "Normal friction (cardboard, dry wood, rough stone)",
                        "Maximum friction (sandpaper, superglue, velcro)"
                    ])
                }
            }),
            upstreamTimeoutMs
        ).then((response) => {
            const result = {
                mass: response.answers.mass.score,
                bounciness: response.answers.bounciness.score,
                friction: response.answers.friction.score
            };
            setCachedResponse(cacheKey, result);
            return result;
        }).finally(() => {
            if (inFlightRequests.get(cacheKey) === requestPromise) {
                inFlightRequests.delete(cacheKey);
            }
        });

        inFlightRequests.set(cacheKey, requestPromise);
        pending = requestPromise;
    }

    try {
        const result = await pending;
        return res.status(200).json({ ...result });
    } catch (e) {
        if (e && e.code === "UPSTREAM_TIMEOUT") {
            return res.status(504).json({ error: "Upstream request timed out" });
        }
        console.error(e);
        return res.status(500).json({ error: e && e.message ? e.message : "Internal server error" });
    }
}

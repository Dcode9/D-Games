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
    if (req.method !== 'POST') {
        return res.status(405).end(); // Method Not Allowed
    }

    const rawConcept = req.body && typeof req.body === 'object' ? req.body.concept : undefined;
    if (typeof rawConcept !== 'string') {
        return res.status(400).json({ error: "No concept provided" });
    }

    const concept = rawConcept.trim();
    if (!concept) {
        return res.status(400).json({ error: "No concept provided" });
    }
    if (concept.length > MAX_INPUT_LENGTH) {
        return res.status(400).json({ error: `Concept must be ${MAX_INPUT_LENGTH} characters or fewer` });
    }

    const apiKey = process.env.TYPESAFE_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: "Missing TYPESAFE_API_KEY" });
    }

    const cacheKey = concept.toLowerCase();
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
                    concept_to_evaluate: concept
                },
                questions: {
                    ethereal: score("On a scale from purely physical to purely ethereal/magical, where does this concept fall?", [
                        "Purely physical (rocks, metal, mundane objects)",
                        "Mostly physical with some abstraction (a machine, biology, complex physical systems)",
                        "Highly abstract or magical, but grounded (energy, thoughts, basic spells)",
                        "Purely ethereal, magical, or conceptual (souls, gods, abstract math, pure light)"
                    ]),
                    chaos: score("On a scale from pure order to pure chaos, where does this concept fall?", [
                        "Pure order (crystals, mathematics, laws, clockwork)",
                        "Mostly ordered (civilization, structured systems, calm weather)",
                        "Mostly chaotic (wild nature, storms, raw emotions, riots)",
                        "Pure chaos (explosions, madness, total entropy, destruction)"
                    ]),
                    creation: score("On a scale from pure destruction to pure creation, where does this concept fall?", [
                        "Pure destruction (annihilation, rot, death, breaking)",
                        "Mostly destructive (decay, fire, consuming, dissolving)",
                        "Mostly creative (healing, building, growing, assembling)",
                        "Pure creation (giving life, synthesizing, divine genesis, birthing)"
                    ])
                }
            }),
            upstreamTimeoutMs
        ).then((response) => {
            const result = {
                ethereal: response.answers.ethereal.score,
                chaos: response.answers.chaos.score,
                creation: response.answers.creation.score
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

import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import evaluateHandler, { __testing as evaluateTesting } from "../api/evaluate.js";
import physicsHandler, { __testing as physicsTesting } from "../api/physics.js";

function createMockRes() {
    const res = {
        statusCode: 200,
        body: undefined,
        ended: false,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.body = payload;
            this.ended = true;
            return this;
        },
        end() {
            this.ended = true;
            return this;
        }
    };
    return res;
}

const HANDLER_SPECS = [
    {
        name: "api/evaluate.js",
        handler: evaluateHandler,
        testing: evaluateTesting,
        field: "concept",
        makeResponse: (n = 1) => ({
            answers: {
                ethereal: { score: 2.5 },
                chaos: { score: 0.5 },
                creation: { score: 2.0 + (n % 10) * 0.05 }
            }
        }),
        expectedFromResponse: (r) => ({
            ethereal: r.answers.ethereal.score,
            chaos: r.answers.chaos.score,
            creation: r.answers.creation.score
        })
    },
    {
        name: "api/physics.js",
        handler: physicsHandler,
        testing: physicsTesting,
        field: "label",
        makeResponse: (n = 1) => ({
            answers: {
                mass: { score: 2.8 },
                bounciness: { score: 0.4 },
                friction: { score: 1.0 + (n % 10) * 0.05 }
            }
        }),
        expectedFromResponse: (r) => ({
            mass: r.answers.mass.score,
            bounciness: r.answers.bounciness.score,
            friction: r.answers.friction.score
        })
    }
];

for (const spec of HANDLER_SPECS) {
    describe(spec.name, () => {
        const originalApiKey = process.env.TYPESAFE_API_KEY;

        beforeEach(() => {
            spec.testing.resetState();
            process.env.TYPESAFE_API_KEY = "test-key-1";
        });

        afterEach(() => {
            spec.testing.resetState();
            if (originalApiKey === undefined) {
                delete process.env.TYPESAFE_API_KEY;
            } else {
                process.env.TYPESAFE_API_KEY = originalApiKey;
            }
        });

        it("rejects non-POST methods with 405", async () => {
            const res = createMockRes();
            await spec.handler({ method: "GET" }, res);
            assert.equal(res.statusCode, 405);
            assert.equal(res.ended, true);
        });

        it("returns 500 when TYPESAFE_API_KEY is missing", async () => {
            delete process.env.TYPESAFE_API_KEY;
            const res = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "diamond" } }, res);
            assert.equal(res.statusCode, 500);
            assert.match(res.body.error, /TYPESAFE_API_KEY/);
        });

        it("validates req.body and rejects missing, non-string, empty, or over-200-char inputs with 400", async () => {
            let calls = 0;
            spec.testing.setClientFactory(() => ({
                async systemOne() {
                    calls++;
                    return spec.makeResponse(calls);
                }
            }));

            const invalidBodies = [
                undefined,
                null,
                "raw-string",
                {},
                { [spec.field]: null },
                { [spec.field]: 123 },
                { [spec.field]: ["array"] },
                { [spec.field]: "" },
                { [spec.field]: "    \t\n  " },
                { [spec.field]: "a".repeat(201) }
            ];

            for (const body of invalidBodies) {
                const res = createMockRes();
                await spec.handler({ method: "POST", body }, res);
                assert.equal(res.statusCode, 400, `Expected 400 for body=${JSON.stringify(body)}`);
                assert.equal(typeof res.body.error, "string");
            }
            assert.equal(calls, 0);

            // Exactly 200 characters is accepted
            const valid200Res = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "x".repeat(200) } }, valid200Res);
            assert.equal(valid200Res.statusCode, 200);
            assert.equal(calls, 1);
        });

        it("reuses TypeSafeClient for same API key and recreates it only when API key changes", async () => {
            const createdKeys = [];
            let systemOneCalls = 0;
            spec.testing.setClientFactory((apiKey) => {
                createdKeys.push(apiKey);
                return {
                    async systemOne() {
                        systemOneCalls++;
                        return spec.makeResponse(systemOneCalls);
                    }
                };
            });

            const res1 = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "item-1" } }, res1);
            assert.equal(res1.statusCode, 200);

            const res2 = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "item-2" } }, res2);
            assert.equal(res2.statusCode, 200);
            assert.deepEqual(createdKeys, ["test-key-1"]);

            // Rotate API key -> new client constructed
            process.env.TYPESAFE_API_KEY = "test-key-2";
            const res3 = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "item-3" } }, res3);
            assert.equal(res3.statusCode, 200);
            assert.deepEqual(createdKeys, ["test-key-1", "test-key-2"]);
        });

        it("caches normalized inputs and serves warm hits directly with exact response shape", async () => {
            let calls = 0;
            const rawResponse = spec.makeResponse(1);
            spec.testing.setClientFactory(() => ({
                async systemOne() {
                    calls++;
                    return rawResponse;
                }
            }));

            const expected = spec.expectedFromResponse(rawResponse);
            const variants = ["  Philosopher's Stone  ", "philosopher's stone", "PHILOSOPHER'S STONE"];

            for (const input of variants) {
                const res = createMockRes();
                await spec.handler({ method: "POST", body: { [spec.field]: input } }, res);
                assert.equal(res.statusCode, 200);
                assert.deepEqual(res.body, expected);
            }
            assert.equal(calls, 1);
        });

        it("enforces bounded 256-entry LRU cache eviction", async () => {
            let calls = 0;
            spec.testing.setClientFactory(() => ({
                async systemOne() {
                    calls++;
                    return spec.makeResponse(calls);
                }
            }));

            // Fill cache to capacity (256 entries: key-0 .. key-255)
            for (let i = 0; i < 256; i++) {
                const res = createMockRes();
                await spec.handler({ method: "POST", body: { [spec.field]: `key-${i}` } }, res);
                assert.equal(res.statusCode, 200);
            }
            assert.equal(calls, 256);
            assert.equal(spec.testing.getStats().cacheSize, 256);

            // Access key-0 to refresh its recency (making key-1 the least recently used)
            const hitRes = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "key-0" } }, hitRes);
            assert.equal(hitRes.statusCode, 200);
            assert.equal(calls, 256);

            // Insert key-256 -> should evict key-1, keeping key-0
            const insertRes = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "key-256" } }, insertRes);
            assert.equal(insertRes.statusCode, 200);
            assert.equal(calls, 257);
            assert.equal(spec.testing.getStats().cacheSize, 256);

            // key-0 is still cached (no new call)
            const stillCachedRes = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "key-0" } }, stillCachedRes);
            assert.equal(stillCachedRes.statusCode, 200);
            assert.equal(calls, 257);

            // key-1 was evicted (triggers a new call)
            const evictedRes = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "key-1" } }, evictedRes);
            assert.equal(evictedRes.statusCode, 200);
            assert.equal(calls, 258);
        });

        it("deduplicates concurrent identical requests and benchmarks N repeated + concurrent hits to 1 call", async () => {
            let calls = 0;
            const rawResponse = spec.makeResponse(7);
            spec.testing.setClientFactory(() => ({
                async systemOne() {
                    calls++;
                    await new Promise((r) => setTimeout(r, 25));
                    return rawResponse;
                }
            }));

            const expected = spec.expectedFromResponse(rawResponse);
            const N = 25;

            // Fire N concurrent duplicate requests (with mixed case and whitespace)
            const concurrentResponses = await Promise.all(
                Array.from({ length: N }, (_, idx) => {
                    const res = createMockRes();
                    const text = idx % 2 === 0 ? "  Flubber  " : "flubber";
                    return spec.handler({ method: "POST", body: { [spec.field]: text } }, res).then(() => res);
                })
            );

            for (const res of concurrentResponses) {
                assert.equal(res.statusCode, 200);
                assert.deepEqual(res.body, expected);
            }
            assert.equal(calls, 1);
            assert.equal(spec.testing.getStats().inFlightSize, 0);

            // Fire N sequential repeated requests (warm cache hits)
            for (let i = 0; i < N; i++) {
                const res = createMockRes();
                await spec.handler({ method: "POST", body: { [spec.field]: "FLUBBER" } }, res);
                assert.equal(res.statusCode, 200);
                assert.deepEqual(res.body, expected);
            }
            assert.equal(calls, 1);
        });

        it("returns 504 on upstream timeout, cleans up in-flight state, and does not cache timeouts", async () => {
            assert.equal(spec.testing.DEFAULT_TIMEOUT_MS, 8000);
            spec.testing.setTimeoutMs(30);

            let calls = 0;
            const successResponse = spec.makeResponse(3);
            spec.testing.setClientFactory(() => ({
                async systemOne() {
                    calls++;
                    if (calls === 1) {
                        // Never settles before timeout
                        return new Promise(() => {});
                    }
                    return successResponse;
                }
            }));

            const timeoutRes = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "slow-input" } }, timeoutRes);
            assert.equal(timeoutRes.statusCode, 504);
            assert.match(timeoutRes.body.error, /timed out/i);
            assert.equal(spec.testing.getStats().inFlightSize, 0);
            assert.equal(spec.testing.getStats().cacheSize, 0);

            // Subsequent retry succeeds
            const retryRes = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "slow-input" } }, retryRes);
            assert.equal(retryRes.statusCode, 200);
            assert.deepEqual(retryRes.body, spec.expectedFromResponse(successResponse));
            assert.equal(calls, 2);
        });

        it("returns 500 on upstream errors, cleans up in-flight state, and does not cache errors", async () => {
            let calls = 0;
            const successResponse = spec.makeResponse(4);
            spec.testing.setClientFactory(() => ({
                async systemOne() {
                    calls++;
                    if (calls === 1) {
                        throw new Error("Upstream exploded");
                    }
                    return successResponse;
                }
            }));

            const errRes = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "flaky-input" } }, errRes);
            assert.equal(errRes.statusCode, 500);
            assert.equal(errRes.body.error, "Upstream exploded");
            assert.equal(spec.testing.getStats().inFlightSize, 0);
            assert.equal(spec.testing.getStats().cacheSize, 0);

            // Retry succeeds
            const retryRes = createMockRes();
            await spec.handler({ method: "POST", body: { [spec.field]: "flaky-input" } }, retryRes);
            assert.equal(retryRes.statusCode, 200);
            assert.deepEqual(retryRes.body, spec.expectedFromResponse(successResponse));
            assert.equal(calls, 2);
        });
    });
}

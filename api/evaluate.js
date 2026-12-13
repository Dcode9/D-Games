import { TypeSafeClient, score } from "@typesafe-ai/sdk";
import {
    guardRequest,
    executeWithTimeout,
    handleUpstreamError
} from "./_lib/guard.js";

export default async function handler(req, res) {
    const guard = await guardRequest(req, res, { fieldName: "concept" });
    if (!guard.ok) return;

    const apiKey = process.env.TYPESAFE_API_KEY;
    if (!apiKey) {
        console.error("[api/evaluate] Missing required AI service API key.");
        return res.status(503).json({ error: "Service temporarily unavailable." });
    }

    const client = new TypeSafeClient({ apiKey });

    try {
        const response = await executeWithTimeout(
            (signal) =>
                client.systemOne(
                    {
                        state: {
                            concept_to_evaluate: guard.value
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
                    },
                    {
                        signal,
                        timeout: guard.timeoutMs,
                        retry: { maxRetries: 0 }
                    }
                ),
            guard.timeoutMs
        );

        const ethereal = response?.answers?.ethereal?.score;
        const chaos = response?.answers?.chaos?.score;
        const creation = response?.answers?.creation?.score;

        if (
            typeof ethereal !== "number" ||
            typeof chaos !== "number" ||
            typeof creation !== "number"
        ) {
            throw new Error("Invalid upstream score payload");
        }

        return res.status(200).json({
            ethereal,
            chaos,
            creation
        });

    } catch (e) {
        return handleUpstreamError(res, "evaluate", e);
    }
}

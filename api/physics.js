import { TypeSafeClient, score } from "@typesafe-ai/sdk";
import {
    guardRequest,
    executeWithTimeout,
    handleUpstreamError
} from "./_lib/guard.js";

export default async function handler(req, res) {
    const guard = await guardRequest(req, res, { fieldName: "label" });
    if (!guard.ok) return;

    const apiKey = process.env.TYPESAFE_API_KEY;
    if (!apiKey) {
        console.error("[api/physics] Missing required AI service API key.");
        return res.status(503).json({ error: "Service temporarily unavailable." });
    }

    const client = new TypeSafeClient({ apiKey });

    try {
        const response = await executeWithTimeout(
            (signal) =>
                client.systemOne(
                    {
                        state: {
                            object_description: guard.value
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
                    },
                    {
                        signal,
                        timeout: guard.timeoutMs,
                        retry: { maxRetries: 0 }
                    }
                ),
            guard.timeoutMs
        );

        const mass = response?.answers?.mass?.score;
        const bounciness = response?.answers?.bounciness?.score;
        const friction = response?.answers?.friction?.score;

        if (
            typeof mass !== "number" ||
            typeof bounciness !== "number" ||
            typeof friction !== "number"
        ) {
            throw new Error("Invalid upstream score payload");
        }

        return res.status(200).json({
            mass,
            bounciness,
            friction
        });

    } catch (e) {
        return handleUpstreamError(res, "physics", e);
    }
}

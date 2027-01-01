import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ProgressPhotoFeedback } from "@/lib/types";

const DataUrlSchema = z
  .string()
  .min(30)
  .max(7_000_000)
  .refine((v) => v.startsWith("data:image/"), "Invalid image data URL");

const AssessRequestSchema = z.object({
  mode: z.enum(["single", "compare"]).default("single"),
  imageDataUrl: DataUrlSchema.optional(),
  beforeImageDataUrl: DataUrlSchema.optional(),
  afterImageDataUrl: DataUrlSchema.optional(),
  angle: z.enum(["front", "side", "back"]).default("front"),
  beforeDate: z.string().max(20).optional(),
  afterDate: z.string().max(20).optional(),
  goal: z.enum(["cut", "maintain", "lean_bulk"]).default("maintain"),
  unit: z.enum(["kg", "lb"]).default("kg"),
  currentWeightKg: z.number().min(25).max(300).optional(),
  targetWeightKg: z.number().min(25).max(300).optional(),
  heightCm: z.number().min(120).max(230).optional(),
  waistCm: z.number().min(40).max(200).optional(),
});

function splitDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const commaIdx = dataUrl.indexOf(",");
  const meta = dataUrl.slice(5, commaIdx);
  return {
    mimeType: meta.split(";")[0] || "image/jpeg",
    data: dataUrl.slice(commaIdx + 1),
  };
}

function buildLocalFallback(
  mode: "single" | "compare",
  goal: string
): ProgressPhotoFeedback {
  return {
    summary:
      mode === "compare"
        ? "Preview mode — connect GEMINI_API_KEY on the server for real side-by-side physique comparison. Track trend weight and waist circumference alongside consistent lighting photos."
        : `Preview mode — connect GEMINI_API_KEY on the server for real visual feedback tailored to your ${goal.replace("_", " ")} goal.`,
    estimatedBfRange: "Preview — unavailable",
    strengths: ["Consistent check-in habit keeps progress measurable."],
    focusAreas: [
      "Keep progressive overload moving on your main compound lifts.",
      "Hit your daily protein target consistently.",
    ],
    postureAndSymmetry: ["Stand relaxed facing straight ahead with even shoulders."],
    photoQualityTip: "Use morning natural light, same distance, and relaxed posture each time.",
    comparisonHighlights:
      mode === "compare"
        ? ["Upload consistent morning lighting photos for accurate side-by-side visual comparisons."]
        : undefined,
    assessedAt: new Date().toISOString(),
    source: "local",
  };
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = AssessRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a valid progress photo under 5 MB." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.mode === "single" && !data.imageDataUrl) {
    return NextResponse.json({ error: "Missing imageDataUrl." }, { status: 400 });
  }
  if (
    data.mode === "compare" &&
    (!data.beforeImageDataUrl || !data.afterImageDataUrl)
  ) {
    return NextResponse.json(
      { error: "Select two photos to compare." },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(buildLocalFallback(data.mode, data.goal));
  }

  const goalText =
    data.goal === "cut"
      ? "Fat loss (retain muscle)"
      : data.goal === "lean_bulk"
      ? "Lean muscle gain"
      : "Maintain / recomposition";

  const statsLine = [
    `Goal: ${goalText}`,
    `Angle: ${data.angle}`,
    data.currentWeightKg ? `Current weight: ${data.currentWeightKg} kg` : null,
    data.targetWeightKg ? `Target weight: ${data.targetWeightKg} kg` : null,
    data.heightCm ? `Height: ${data.heightCm} cm` : null,
    data.waistCm ? `Latest waist: ${data.waistCm} cm` : null,
    data.mode === "compare" && data.beforeDate && data.afterDate
      ? `Dates: Before ${data.beforeDate} vs After ${data.afterDate}`
      : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const instruction = [
    "You are a supportive, objective, evidence-based UK strength & physique coach reviewing private progress check-in photo(s).",
    "SAFETY & TONE RULES:",
    "- Be respectful, encouraging, realistic, and strictly non-judgmental. Never insult or shame the user's body.",
    "- Do NOT diagnose medical conditions or recommend extreme dieting/unsafe deficits.",
    "- Always acknowledge visually that body fat estimates from photos are rough ranges affected by lighting, hydration, clothing, pump, and camera angle.",
    "- If the photo does not clearly show the torso/physique (e.g. clothed, dark, cropped, or unrelated object), say so politely and set estimatedBfRange to \"Unclear from photo\".",
    "- Respond ONLY with valid JSON with these exact keys:",
    data.mode === "compare"
      ? '  { "summary": string, "estimatedBfRange": string, "strengths": string[], "focusAreas": string[], "postureAndSymmetry": string[], "photoQualityTip": string, "comparisonHighlights": string[] }'
      : '  { "summary": string, "estimatedBfRange": string, "strengths": string[], "focusAreas": string[], "postureAndSymmetry": string[], "photoQualityTip": string }',
    "- Keep each array to 2–3 concise, practical bullet strings tailored to the user's goal (gym exercise focus, protein, recovery, waist/trend tracking).",
    "- Use metric (kg, cm) where citing numbers.",
    "",
    `USER CONTEXT: ${statsLine}`,
    data.mode === "compare"
      ? "Image 1 is BEFORE. Image 2 is AFTER. Compare visual changes objectively (waistline, upper-body fullness, conditioning, shoulder/back width, posture) and remind them of any lighting/angle differences."
      : "Review this single check-in photo objectively and give constructive next-block gym + nutrition focus tips.",
  ].join("\n");

  const parts: Array<
    { text: string } | { inline_data: { mime_type: string; data: string } }
  > = [{ text: instruction }];

  if (data.mode === "compare") {
    const before = splitDataUrl(data.beforeImageDataUrl!);
    const after = splitDataUrl(data.afterImageDataUrl!);
    parts.push({ text: `BEFORE (${data.beforeDate ?? "earlier"}):` });
    parts.push({ inline_data: { mime_type: before.mimeType, data: before.data } });
    parts.push({ text: `AFTER (${data.afterDate ?? "later"}):` });
    parts.push({ inline_data: { mime_type: after.mimeType, data: after.data } });
  } else {
    const single = splitDataUrl(data.imageDataUrl!);
    parts.push({ inline_data: { mime_type: single.mimeType, data: single.data } });
  }

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.35,
            maxOutputTokens: 1100,
            ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[progress/assess] Gemini error:", res.status, errText.slice(0, 240));
      return NextResponse.json(
        {
          error: `AI photo assessment returned HTTP ${res.status}. Please try again in a moment.`,
        },
        { status: 502 }
      );
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = json.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!raw) {
      return NextResponse.json(
        { error: "AI returned an empty response. Try a clearer photo with good lighting." },
        { status: 502 }
      );
    }

    const ai = JSON.parse(raw) as Partial<ProgressPhotoFeedback>;
    const toList = (v: unknown) =>
      Array.isArray(v)
        ? v
            .map((s) => String(s).trim())
            .filter(Boolean)
            .slice(0, 4)
        : [];

    const feedback: ProgressPhotoFeedback = {
      summary: String(ai.summary || "Check-in reviewed — keep tracking consistently.").trim(),
      estimatedBfRange: String(ai.estimatedBfRange || "Rough estimate unavailable").slice(0, 48),
      strengths: toList(ai.strengths),
      focusAreas: toList(ai.focusAreas),
      postureAndSymmetry: toList(ai.postureAndSymmetry),
      photoQualityTip: String(
        ai.photoQualityTip ||
          "Use consistent morning lighting, distance, and a relaxed stance."
      ).trim(),
      comparisonHighlights:
        data.mode === "compare" ? toList(ai.comparisonHighlights) : undefined,
      assessedAt: new Date().toISOString(),
      source: "gemini",
    };

    return NextResponse.json(feedback);
  } catch (err) {
    console.error("[progress/assess] error:", err);
    return NextResponse.json(
      { error: "Couldn't analyse the photo right now. Please try again." },
      { status: 502 }
    );
  }
}

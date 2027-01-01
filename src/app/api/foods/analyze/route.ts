import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PhotoAnalysisResult } from "@/lib/types";

const AnalyzeSchema = z.object({
  imageDataUrl: z
    .string()
    .min(20)
    .max(7_000_000)
    .refine((v) => v.startsWith("data:image/"), "Invalid image data URL"),
  mode: z.enum(["plate", "label"]).default("plate"),
  note: z.string().max(400).optional(),
});

function buildSimulatedResult(mode: "plate" | "label", note?: string): PhotoAnalysisResult {
  if (mode === "label") {
    return {
      name: note?.trim() || "UK Packaged Product (Preview Label Scan)",
      source: "label_scan",
      confidence: "medium",
      servingLabel: "1 serving (100g)",
      servingGrams: 100,
      macros: { kcal: 168, protein: 21, carbs: 14, fat: 3 },
      components: [
        { name: "Protein fraction", grams: 21, kcal: 84, protein: 21, carbs: 0, fat: 0 },
        { name: "Carbohydrate fraction", grams: 14, kcal: 56, protein: 0, carbs: 14, fat: 0 },
        { name: "Fat fraction", grams: 3, kcal: 27, protein: 0, carbs: 0, fat: 3 },
      ],
      reasoning:
        "Preview mode — add GEMINI_API_KEY in .env.local for real OCR nutrition label extraction. You can adjust every macro below before saving.",
      isSimulated: true,
    };
  }

  return {
    name: note?.trim() || "Chicken, Rice & Greens Plate (Preview)",
    source: "ai_estimate",
    confidence: "medium",
    servingLabel: "1 plated meal",
    servingGrams: 420,
    macros: { kcal: 590, protein: 46, carbs: 61, fat: 16 },
    components: [
      { name: "Grilled chicken breast", grams: 160, kcal: 264, protein: 41, carbs: 0, fat: 6 },
      { name: "Cooked basmati rice", grams: 180, kcal: 234, protein: 4, carbs: 51, fat: 1 },
      { name: "Greens + dressing/oil", grams: 80, kcal: 92, protein: 1, carbs: 10, fat: 9 },
    ],
    reasoning:
      "Preview mode — connect GEMINI_API_KEY on the server for live photo recognition. Use Portion and Cooking Oil chips below to refine the estimate.",
    isSimulated: true,
  };
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = AnalyzeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please upload a valid image (under 5 MB)." },
      { status: 400 }
    );
  }

  const { imageDataUrl, mode, note } = parsed.data;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(buildSimulatedResult(mode, note));
  }

  const commaIdx = imageDataUrl.indexOf(",");
  const meta = imageDataUrl.slice(5, commaIdx);
  const mimeType = meta.split(";")[0] || "image/jpeg";
  const base64Data = imageDataUrl.slice(commaIdx + 1);

  const instruction =
    mode === "label"
      ? `Extract exact nutrition values per serving from this UK/packaged food nutrition label. User note: "${note || "none"}". Return ONLY valid JSON with keys: name (string), confidence ("high"|"medium"|"low"), servingLabel (string), servingGrams (number), macros ({kcal, protein, carbs, fat}), components (array of {name, grams, kcal, protein, carbs, fat}), reasoning (short string). Never invent certainty if blurry.`
      : `Estimate the food items and macros in this plated meal photo conservatively (account gently for typical cooking oils). Assume UK portions. User note: "${note || "none"}". Return ONLY valid JSON with keys: name (string), confidence ("high"|"medium"|"low"), servingLabel (string), servingGrams (number), macros ({kcal, protein, carbs, fat}), components (array of {name, grams, kcal, protein, carbs, fat}), reasoning (short concise string mentioning uncertainty).`;

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: instruction },
                { inline_data: { mime_type: mimeType, data: base64Data } },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
            maxOutputTokens: 900,
            ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[analyze] Gemini error:", res.status, errText.slice(0, 240));
      return NextResponse.json(
        { error: `AI photo analysis returned HTTP ${res.status}. Please try again or enter macros manually.` },
        { status: 502 }
      );
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return NextResponse.json(buildSimulatedResult(mode, note));
    }

    const ai = JSON.parse(text) as Partial<PhotoAnalysisResult>;
    const result: PhotoAnalysisResult = {
      name: String(ai.name || note || "Uploaded meal"),
      source: mode === "label" ? "label_scan" : "ai_estimate",
      confidence:
        ai.confidence === "high" || ai.confidence === "low" ? ai.confidence : "medium",
      servingLabel: String(ai.servingLabel || "1 serving"),
      servingGrams: Math.max(1, Math.round(Number(ai.servingGrams) || 250)),
      macros: {
        kcal: Math.max(0, Math.round(Number(ai.macros?.kcal) || 0)),
        protein: Math.max(0, Math.round((Number(ai.macros?.protein) || 0) * 10) / 10),
        carbs: Math.max(0, Math.round((Number(ai.macros?.carbs) || 0) * 10) / 10),
        fat: Math.max(0, Math.round((Number(ai.macros?.fat) || 0) * 10) / 10),
      },
      components: Array.isArray(ai.components)
        ? ai.components.slice(0, 8).map((c) => ({
            name: String(c.name || "Item"),
            grams: Math.max(0, Math.round(Number(c.grams) || 0)),
            kcal: Math.max(0, Math.round(Number(c.kcal) || 0)),
            protein: Math.max(0, Math.round(Number(c.protein) || 0)),
            carbs: Math.max(0, Math.round(Number(c.carbs) || 0)),
            fat: Math.max(0, Math.round(Number(c.fat) || 0)),
          }))
        : [],
      reasoning: String(
        ai.reasoning || "Estimate derived from image — adjust portion or oil chips if needed."
      ),
      isSimulated: false,
    };

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(buildSimulatedResult(mode, note));
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MacroValues, MealSlot, SuggestedMealAction } from "@/lib/types";

const Schema = z.object({
  imageDataUrl: z
    .string()
    .min(20)
    .max(7_000_000)
    .refine((v) => v.startsWith("data:image/"), "Invalid image"),
  prompt: z.string().max(500).optional(),
  remainingKcal: z.number(),
  remainingProtein: z.number(),
  isTrainingDay: z.boolean(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = Schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please attach a valid image." }, { status: 400 });
  }

  const { imageDataUrl, prompt, remainingKcal, remainingProtein, isTrainingDay } =
    parsed.data;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      reply:
        "Add `GEMINI_API_KEY` on the server to analyse fridge, menu, or meal photos right inside Coach.",
      suggestedMeals: [],
      source: "local",
    });
  }

  const commaIdx = imageDataUrl.indexOf(",");
  const mimeType = imageDataUrl.slice(5, commaIdx).split(";")[0] || "image/jpeg";
  const base64Data = imageDataUrl.slice(commaIdx + 1);

  const instruction = [
    "You are a concise, friendly UK gym & nutrition coach looking at a photo the user just sent (it could be a restaurant menu, an open fridge/pantry, a plated meal, or a nutrition label).",
    `User note: "${prompt?.trim() || "What should I eat / log from this?"}"`,
    `User has ${Math.round(remainingKcal)} kcal and ${Math.round(remainingProtein)}g protein left today (${isTrainingDay ? "training day" : "rest day"}).`,
    'Respond ONLY with valid JSON: { "reply": string, "suggestedMeals": Array<{ "name": string, "brand": string, "servingLabel": string, "slot": "breakfast"|"lunch"|"dinner"|"snack"|"drinks", "macros": { "kcal": number, "protein": number, "carbs": number, "fat": number } }> }',
    "If it's a menu or fridge, suggest the single best 1–2 realistic picks matching their macros left. If it's a meal/label, estimate/read its macros accurately and flag uncertainty plainly.",
  ].join("\n");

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
            temperature: 0.3,
            maxOutputTokens: 1000,
            ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: `AI vision returned HTTP ${res.status}.` },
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
        { error: "AI returned an empty photo response." },
        { status: 502 }
      );
    }

    const ai = JSON.parse(raw) as {
      reply?: string;
      suggestedMeals?: Array<{
        name?: string;
        brand?: string;
        servingLabel?: string;
        slot?: string;
        macros?: Partial<MacroValues>;
      }>;
    };

    const validSlots = new Set<MealSlot>(["breakfast", "lunch", "dinner", "snack", "drinks"]);
    const suggestedMeals: SuggestedMealAction[] = (
      Array.isArray(ai.suggestedMeals) ? ai.suggestedMeals : []
    )
      .filter((m) => m && m.name && Number(m.macros?.kcal) > 0)
      .slice(0, 3)
      .map((m, idx) => ({
        id: `smp_${Date.now()}_${idx}`,
        name: String(m.name).slice(0, 72),
        brand: m.brand ? String(m.brand).slice(0, 40) : undefined,
        servingLabel: String(m.servingLabel || "1 serving").slice(0, 40),
        slot: validSlots.has(m.slot as MealSlot) ? (m.slot as MealSlot) : "dinner",
        macros: {
          kcal: Math.max(0, Math.round(Number(m.macros?.kcal) || 0)),
          protein: Math.max(0, Math.round(Number(m.macros?.protein) || 0)),
          carbs: Math.max(0, Math.round(Number(m.macros?.carbs) || 0)),
          fat: Math.max(0, Math.round(Number(m.macros?.fat) || 0)),
        },
      }));

    return NextResponse.json({
      reply: String(ai.reply || "Here's what I spotted in the photo."),
      suggestedMeals,
      source: "gemini",
    });
  } catch {
    return NextResponse.json(
      { error: "Could not analyse photo right now." },
      { status: 500 }
    );
  }
}

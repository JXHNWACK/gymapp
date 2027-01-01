import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MealSlot } from "@/lib/types";
import { UK_REFERENCE_FOODS } from "@/lib/uk-foods";

const ParseVoiceSchema = z.object({
  transcript: z.string().min(2).max(500),
  defaultSlot: z.enum(["breakfast", "lunch", "dinner", "snack", "drinks"]).optional(),
});

interface ParsedVoiceItem {
  name: string;
  brand?: string;
  servingLabel: string;
  slot: MealSlot;
  macros: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber?: number;
    caffeineMg?: number;
  };
}

function localFallbackParse(transcript: string, defaultSlot: MealSlot): ParsedVoiceItem[] {
  const lower = transcript.toLowerCase();
  const matches = UK_REFERENCE_FOODS.filter((f) => {
    const tokens = f.name.toLowerCase().split(/\s+/).filter((t) => t.length > 3);
    const brandHit = f.brand && lower.includes(f.brand.toLowerCase().split(" ")[0]);
    const nameHits = tokens.filter((t) => lower.includes(t)).length;
    return nameHits >= 2 || (brandHit && nameHits >= 1);
  }).slice(0, 4);

  return matches.map((m) => ({
    name: m.name,
    brand: m.brand,
    servingLabel: m.servingLabel,
    slot: defaultSlot,
    macros: m.macros,
  }));
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ParseVoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please speak or type what you ate." }, { status: 400 });
  }

  const { transcript, defaultSlot = "lunch" } = parsed.data;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return NextResponse.json({
      items: localFallbackParse(transcript, defaultSlot),
      source: "local",
    });
  }

  const systemPrompt = [
    "You convert short spoken UK food diary entries into structured meal items.",
    'Respond ONLY with valid JSON: { "items": Array<{ "name": string, "brand"?: string, "servingLabel": string, "slot": "breakfast"|"lunch"|"dinner"|"snack"|"drinks", "macros": { "kcal": number, "protein": number, "carbs": number, "fat": number, "fiber"?: number, "caffeineMg"?: number } }> }',
    `- Default slot when unclear: "${defaultSlot}". Use "drinks" for coffee, tea, energy drinks, soft drinks, shakes.`,
    "- Use realistic UK portion sizes and UK supermarket/chain nutrition values (e.g. Weetabix, Tesco, M&S, Costa, Nando's, Monster, Coke Zero).",
    "- Include caffeineMg for coffees, teas, colas, energy drinks; include fiber (grams) when relevant.",
    "- Split multi-item sentences into separate items (max 6 items). Ensure macros reasonably match kcal.",
  ].join("\n");

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: transcript }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.25,
            maxOutputTokens: 900,
            ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({
        items: localFallbackParse(transcript, defaultSlot),
        source: "local",
      });
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = json.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!raw) {
      return NextResponse.json({
        items: localFallbackParse(transcript, defaultSlot),
        source: "local",
      });
    }

    const data = JSON.parse(raw) as { items?: Partial<ParsedVoiceItem>[] };
    const validSlots = new Set<MealSlot>(["breakfast", "lunch", "dinner", "snack", "drinks"]);
    const items: ParsedVoiceItem[] = (Array.isArray(data.items) ? data.items : [])
      .filter((it) => it && it.name && Number.isFinite(Number(it.macros?.kcal)))
      .slice(0, 6)
      .map((it) => ({
        name: String(it.name).slice(0, 72),
        brand: it.brand ? String(it.brand).slice(0, 40) : undefined,
        servingLabel: String(it.servingLabel || "1 serving").slice(0, 40),
        slot: validSlots.has(it.slot as MealSlot) ? (it.slot as MealSlot) : defaultSlot,
        macros: {
          kcal: Math.max(0, Math.round(Number(it.macros?.kcal) || 0)),
          protein: Math.max(0, Math.round(Number(it.macros?.protein) || 0)),
          carbs: Math.max(0, Math.round(Number(it.macros?.carbs) || 0)),
          fat: Math.max(0, Math.round(Number(it.macros?.fat) || 0)),
          fiber:
            it.macros?.fiber !== undefined
              ? Math.max(0, Math.round(Number(it.macros.fiber) * 10) / 10)
              : undefined,
          caffeineMg:
            it.macros?.caffeineMg !== undefined
              ? Math.max(0, Math.round(Number(it.macros.caffeineMg)))
              : undefined,
        },
      }));

    return NextResponse.json({ items, source: "gemini" });
  } catch {
    return NextResponse.json({
      items: localFallbackParse(transcript, defaultSlot),
      source: "local",
    });
  }
}

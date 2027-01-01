import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildLocalCoachReply } from "@/lib/coach-engine";
import {
  MacroValues,
  MealLogEntry,
  MealSlot,
  SuggestedMealAction,
  UserProfile,
  WorkoutPlanDay,
  WorkoutSessionLog,
} from "@/lib/types";

const HistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(2000),
});

const CoachRequestSchema = z.object({
  prompt: z.string().min(1).max(1500),
  history: z.array(HistoryItemSchema).max(12).optional(),
  context: z.object({
    profile: z.custom<UserProfile>(),
    consumed: z.custom<MacroValues>(),
    targets: z.custom<MacroValues>(),
    isTrainingDay: z.boolean(),
    plannedToday: z.custom<WorkoutPlanDay>().optional(),
    recentSessions: z.array(z.custom<WorkoutSessionLog>()).max(20),
    todayMeals: z.array(z.custom<MealLogEntry>()).max(30).optional(),
    todayMealsCount: z.number(),
    checkIn: z
      .object({
        steps: z.number().optional(),
        sleepHours: z.number().optional(),
        energy: z.number().optional(),
      })
      .optional(),
  }),
});

function inferMealSlot(): MealSlot {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 21) return "dinner";
  return "snack";
}

function fallbackSuggestedMeals(prompt: string): SuggestedMealAction[] {
  const q = prompt.toLowerCase();
  const slot = inferMealSlot();
  if (/nando|eat out|restaurant|pret|wagamama|takeaway/.test(q)) {
    return [
      {
        id: `sm_${Date.now()}_1`,
        name: "Chicken Butterfly (Medium) + Macho Peas",
        brand: "Nando's UK",
        servingLabel: "1 meal",
        slot: "dinner",
        macros: { kcal: 503, protein: 72, carbs: 15, fat: 16 },
      },
      {
        id: `sm_${Date.now()}_2`,
        name: "Chicken Ramen",
        brand: "wagamama",
        servingLabel: "1 bowl",
        slot: "dinner",
        macros: { kcal: 615, protein: 43, carbs: 74, fat: 15 },
      },
    ];
  }
  if (/pre.?workout|snack|tesco|protein/.test(q)) {
    return [
      {
        id: `sm_${Date.now()}_1`,
        name: "Icelandic Style Skyr Yogurt",
        brand: "Tesco",
        servingLabel: "200g serving",
        slot: "snack",
        macros: { kcal: 126, protein: 22, carbs: 8, fat: 0.4 },
      },
    ];
  }
  if (/lift|progress|bench|squat|plateau/.test(q)) {
    return [];
  }
  return [
    {
      id: `sm_${Date.now()}_1`,
      name: "High Protein Chicken Arrabbiata",
      brand: "M&S Food",
      servingLabel: "1 ready meal (400g)",
      slot,
      macros: { kcal: 425, protein: 40, carbs: 49, fat: 6 },
    },
  ];
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = CoachRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const { prompt, history = [], context } = parsed.data;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return NextResponse.json({
      reply: buildLocalCoachReply(prompt, context),
      suggestedMeals: fallbackSuggestedMeals(prompt),
      source: "local",
    });
  }

  const remKcal = Math.round(context.targets.kcal - context.consumed.kcal);
  const remP = Math.round(context.targets.protein - context.consumed.protein);
  const remC = Math.round(context.targets.carbs - context.consumed.carbs);
  const remF = Math.round(context.targets.fat - context.consumed.fat);

  const todayMealsSummary = (context.todayMeals ?? [])
    .map(
      (m) =>
        `${m.slot}: ${m.brand ? `${m.brand} ` : ""}${m.name} (${Math.round(m.macros.kcal)} kcal, ${Math.round(m.macros.protein)}g P)`
    )
    .join("; ");

  const liftsSummary = context.recentSessions
    .slice(0, 6)
    .map((s) => {
      const exList = s.exercises
        .slice(0, 4)
        .map((e) => {
          const top = e.sets
            .filter((st) => st.completed && st.type !== "warmup")
            .sort((a, b) => b.weightKg * b.reps - a.weightKg * a.reps)[0];
          return top ? `${e.name} ${top.weightKg}kg×${top.reps}` : e.name;
        })
        .join(", ");
      return `${s.date} (${s.title}): ${exList}`;
    })
    .join(" | ");

  const systemPrompt = [
    `You are ${context.profile.name}'s friendly, straight-talking UK gym & nutrition coach inside their personal fitness app.`,
    "RULES:",
    "- Respond ONLY with valid JSON: { \"reply\": string, \"suggestedMeals\": Array<{ \"name\": string, \"brand\": string, \"servingLabel\": string, \"slot\": \"breakfast\"|\"lunch\"|\"dinner\"|\"snack\"|\"drinks\", \"macros\": { \"kcal\": number, \"protein\": number, \"carbs\": number, \"fat\": number } }> }",
    "- Keep `reply` punchy, clean, everyday English using short `- ` bullet points and **bold numbers**.",
    "- Include 1–3 items in `suggestedMeals` ONLY when recommending specific foods, meals, snacks, or UK restaurant orders so the user can tap once to log them! Leave `suggestedMeals` as `[]` for pure gym/training/theory questions.",
    `- STRICTLY respect today's day type: Today is a **${context.isTrainingDay ? `TRAINING DAY (${context.plannedToday?.label ?? "Workout"})` : "REST DAY"}**. Never contradict this.`,
    "- Use real UK shops & chains when suggesting food (Tesco, M&S Food, Sainsbury's, Aldi UK, Waitrose, Boots UK, Nando's UK, Pret A Manger, wagamama, Popeyes UK, Greggs, KFC UK, Subway UK, Myprotein). Ensure macros match kcal reasonably.",
    `- Use ${context.profile.unit} for weights and metric (g, ml) for food.`,
    "- General fitness/nutrition coaching only (not medical advice).",
    "",
    "LIVE USER SNAPSHOT:",
    `- Name: ${context.profile.name} | Goal: ${context.profile.goal} | Age: ${context.profile.age} | Height: ${context.profile.heightCm}cm | Weight: ${context.profile.currentWeightKg}kg (target ${context.profile.targetWeightKg}kg)`,
    ...(context.profile.preferredChains?.length
      ? [`- Favourite UK shops/chains: ${context.profile.preferredChains.join(", ")}`]
      : []),
    ...(context.profile.onboarding
      ? [
          `- Preferences & Health Profile: ${context.profile.onboarding.experience}, ${context.profile.onboarding.daysPerWeek} gym days/wk (${context.profile.onboarding.equipment.replace("_", " ")}), pace: ${context.profile.onboarding.pace}, daily job: ${context.profile.onboarding.jobActivity.replace("_", " ")}`,
          `- Diet prefs: ${context.profile.onboarding.dietPrefs.join(", ") || "No restrictions"}${context.profile.onboarding.foodAvoids ? ` | Avoid/dislikes: ${context.profile.onboarding.foodAvoids}` : ""}`,
          `- Aches/injuries to avoid: ${context.profile.onboarding.injuries.join(", ") || "None"}`,
          `- Biggest struggles: ${context.profile.onboarding.biggestBlockers?.length ? context.profile.onboarding.biggestBlockers.join(", ") : context.profile.onboarding.biggestBlocker}`,
        ]
      : []),
    `- Daily target: ${context.targets.kcal} kcal (${context.targets.protein}g P / ${context.targets.carbs}g C / ${context.targets.fat}g F)`,
    `- Eaten so far: ${Math.round(context.consumed.kcal)} kcal (${Math.round(context.consumed.protein)}g P / ${Math.round(context.consumed.carbs)}g C / ${Math.round(context.consumed.fat)}g F)`,
    `- REMAINING TODAY: ${remKcal} kcal (${remP}g P / ${remC}g C / ${remF}g F)`,
    `- Today's meals logged: ${todayMealsSummary || "None yet"}`,
    ...(context.checkIn
      ? [
          `- Today's recovery check-in: ${context.checkIn.sleepHours !== undefined ? `${context.checkIn.sleepHours}h sleep` : "sleep not logged"} · ${context.checkIn.steps !== undefined ? `${context.checkIn.steps.toLocaleString()} steps` : "steps not logged"} · ${context.checkIn.energy !== undefined ? `energy ${context.checkIn.energy}/5` : "energy not logged"}`,
        ]
      : []),
    `- Recent gym diary: ${liftsSummary || "No sessions logged yet"}`,
  ].join("\n");

  const contents = [
    ...history.slice(-8).map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }],
    })),
    { role: "user", parts: [{ text: prompt }] },
  ];

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.45,
            maxOutputTokens: 1200,
            ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({
        reply: buildLocalCoachReply(prompt, context),
        suggestedMeals: fallbackSuggestedMeals(prompt),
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
        reply: buildLocalCoachReply(prompt, context),
        suggestedMeals: fallbackSuggestedMeals(prompt),
        source: "local",
      });
    }

    const parsedJson = JSON.parse(raw) as {
      reply?: string;
      suggestedMeals?: Array<{
        name?: string;
        brand?: string;
        servingLabel?: string;
        slot?: string;
        macros?: Partial<MacroValues>;
      }>;
    };

    const reply = String(parsedJson.reply || "").trim();
    if (!reply) {
      return NextResponse.json({
        reply: buildLocalCoachReply(prompt, context),
        suggestedMeals: fallbackSuggestedMeals(prompt),
        source: "local",
      });
    }

    const validSlots = new Set<MealSlot>(["breakfast", "lunch", "dinner", "snack", "drinks"]);
    const suggestedMeals: SuggestedMealAction[] = (
      Array.isArray(parsedJson.suggestedMeals) ? parsedJson.suggestedMeals : []
    )
      .filter((m) => m && m.name && Number(m.macros?.kcal) > 0)
      .slice(0, 3)
      .map((m, idx) => {
        const slot = validSlots.has(m.slot as MealSlot)
          ? (m.slot as MealSlot)
          : inferMealSlot();
        return {
          id: `sm_${Date.now()}_${idx}`,
          name: String(m.name).slice(0, 72),
          brand: m.brand ? String(m.brand).slice(0, 40) : undefined,
          servingLabel: String(m.servingLabel || "1 serving").slice(0, 40),
          slot,
          macros: {
            kcal: Math.max(0, Math.round(Number(m.macros?.kcal) || 0)),
            protein: Math.max(0, Math.round(Number(m.macros?.protein) || 0)),
            carbs: Math.max(0, Math.round(Number(m.macros?.carbs) || 0)),
            fat: Math.max(0, Math.round(Number(m.macros?.fat) || 0)),
          },
        };
      });

    return NextResponse.json({ reply, suggestedMeals, source: "gemini" });
  } catch {
    return NextResponse.json({
      reply: buildLocalCoachReply(prompt, context),
      suggestedMeals: fallbackSuggestedMeals(prompt),
      source: "local",
    });
  }
}

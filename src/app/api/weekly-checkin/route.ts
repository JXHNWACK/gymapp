import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { GoalType, MacroValues } from "@/lib/types";

const CheckInSchema = z.object({
  name: z.string(),
  goal: z.enum(["cut", "maintain", "lean_bulk"]),
  currentTargets: z.custom<MacroValues>(),
  avgKcal7d: z.number(),
  avgProtein7d: z.number(),
  daysLogged: z.number(),
  weightDeltaKg: z.number().nullable(),
  workouts7d: z.number(),
  prs7d: z.number(),
});

export interface CheckInResult {
  headline: string;
  summary: string;
  recommendedDeltaKcal: number;
  recommendedTargets: MacroValues;
  reason: string;
  source: "gemini" | "local";
}

function computeLocalRecommendation(input: z.infer<typeof CheckInSchema>): CheckInResult {
  const { goal, currentTargets, avgKcal7d, weightDeltaKg, workouts7d, daysLogged } = input;
  let delta = 0;
  let headline = "Hold steady — right on pace";
  let reason = "Not enough trend shift yet to change calories.";

  if (daysLogged < 3 || weightDeltaKg === null) {
    headline = "Keep logging to unlock adjustments";
    reason = "Log at least 3 days of food and 2 weigh-ins for a reliable trend adjustment.";
  } else if (goal === "cut") {
    if (weightDeltaKg >= -0.15) {
      delta = -100;
      headline = "Slight stall — trim 100 kcal";
      reason = `Trend weight moved ${weightDeltaKg >= 0 ? "+" : ""}${weightDeltaKg.toFixed(1)} kg this week on ~${Math.round(avgKcal7d)} kcal/day.`;
    } else if (weightDeltaKg < -0.95) {
      delta = 125;
      headline = "Dropping fast — add 125 kcal";
      reason = `Trend dropped ${weightDeltaKg.toFixed(1)} kg this week. Adding a few carbs protects muscle & gym energy.`;
    } else {
      headline = "Fat loss dialed in";
      reason = `Steady ${weightDeltaKg.toFixed(1)} kg drop with ${workouts7d} workouts logged.`;
    }
  } else if (goal === "lean_bulk") {
    if (weightDeltaKg <= 0.05) {
      delta = 150;
      headline = "Push calories up +150 kcal";
      reason = `Scale stayed flat (${weightDeltaKg.toFixed(1)} kg) — add ~38g carbs to fuel growth.`;
    } else if (weightDeltaKg > 0.6) {
      delta = -100;
      headline = "Gaining quickly — ease −100 kcal";
      reason = `Trend rose +${weightDeltaKg.toFixed(1)} kg this week. Trimming slightly keeps gains lean.`;
    } else {
      headline = "Lean bulk right in the sweet spot";
      reason = `Up +${weightDeltaKg.toFixed(1)} kg steadily across ${workouts7d} sessions.`;
    }
  } else if (Math.abs(weightDeltaKg) > 0.45) {
    delta = weightDeltaKg > 0 ? -100 : 100;
    headline = delta < 0 ? "Tiny drift up — trim 100 kcal" : "Tiny drift down — add 100 kcal";
    reason = `Maintenance trend shifted ${weightDeltaKg > 0 ? "+" : ""}${weightDeltaKg.toFixed(1)} kg.`;
  }

  const nextKcal = Math.max(1300, Math.round((currentTargets.kcal + delta) / 10) * 10);
  const nextCarbs = Math.max(60, Math.round(currentTargets.carbs + delta / 4));
  const recommendedTargets: MacroValues = {
    kcal: nextKcal,
    protein: currentTargets.protein,
    carbs: nextCarbs,
    fat: currentTargets.fat,
  };

  return {
    headline,
    summary: `Logged ${daysLogged}/7 nutrition days (~${Math.round(avgKcal7d)} kcal avg), ${workouts7d} workouts, and ${input.prs7d} PRs.`,
    recommendedDeltaKcal: nextKcal - currentTargets.kcal,
    recommendedTargets,
    reason,
    source: "local",
  };
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = CheckInSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const base = computeLocalRecommendation(parsed.data);
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json(base);

  const goalLabel: Record<GoalType, string> = {
    cut: "fat loss",
    maintain: "maintenance",
    lean_bulk: "lean bulk",
  };

  const prompt = [
    `Write a super crisp 2-sentence weekly fitness check-in summary for ${parsed.data.name} (goal: ${goalLabel[parsed.data.goal]}).`,
    `Data: ${parsed.data.daysLogged} food days logged (avg ${Math.round(parsed.data.avgKcal7d)} kcal, ${Math.round(parsed.data.avgProtein7d)}g P), weight change ${parsed.data.weightDeltaKg !== null ? `${parsed.data.weightDeltaKg.toFixed(1)} kg` : "unknown"}, ${parsed.data.workouts7d} workouts, ${parsed.data.prs7d} PRs.`,
    `Calculated calorie adjustment: ${base.recommendedDeltaKcal >= 0 ? "+" : ""}${base.recommendedDeltaKcal} kcal/day (new target ${base.recommendedTargets.kcal} kcal).`,
    "Plain everyday UK English, encouraging, no hype, max 40 words. Return plain text only.",
  ].join("\n");

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 200,
            ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      }
    );
    if (!res.ok) return NextResponse.json(base);
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text) return NextResponse.json(base);
    return NextResponse.json({ ...base, summary: text, source: "gemini" });
  } catch {
    return NextResponse.json(base);
  }
}

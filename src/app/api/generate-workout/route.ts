import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { EXERCISES } from "@/lib/exercises";
import { ExerciseDefinition } from "@/lib/types";

const RequestSchema = z.object({
  focus: z.string().min(1).max(120),
  durationMin: z.number().min(15).max(120).default(45),
  equipment: z
    .enum(["full_gym", "dumbbells", "machines", "bodyweight"])
    .default("full_gym"),
  experience: z.enum(["beginner", "intermediate"]).default("beginner"),
  notes: z.string().max(400).optional(),
});

interface GeneratedExercise {
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  restSec: number;
  reason?: string;
}

export interface GeneratedWorkoutResponse {
  title: string;
  focus: string;
  estimatedMin: number;
  coachNote: string;
  exercises: GeneratedExercise[];
  source: "gemini" | "local";
}

function buildFallbackWorkout(
  params: z.infer<typeof RequestSchema>
): GeneratedWorkoutResponse {
  const f = params.focus.toLowerCase();
  const count = params.durationMin <= 30 ? 4 : params.durationMin <= 45 ? 5 : 6;

  const equipFilter = (e: ExerciseDefinition) => {
    if (params.equipment === "dumbbells") return e.equipment === "Dumbbell" || e.equipment === "Bodyweight";
    if (params.equipment === "machines") return e.equipment === "Machine" || e.equipment === "Cable" || e.equipment === "Smith Machine";
    if (params.equipment === "bodyweight") return e.equipment === "Bodyweight" || e.equipment === "Dumbbell";
    return true;
  };

  let targetMuscles: string[] = ["Chest", "Back", "Quads", "Hamstrings", "Shoulders", "Core"];
  if (/chest|push/.test(f)) targetMuscles = ["Chest", "Shoulders", "Triceps"];
  else if (/back|pull/.test(f)) targetMuscles = ["Back", "Biceps", "Shoulders"];
  else if (/leg|glute|lower|squat/.test(f)) targetMuscles = ["Quads", "Hamstrings", "Glutes", "Core"];
  else if (/arm|bicep|tricep|shoulder/.test(f)) targetMuscles = ["Shoulders", "Biceps", "Triceps", "Chest"];

  const pool = EXERCISES.filter(
    (e) => targetMuscles.includes(e.muscle) && equipFilter(e)
  );
  const finalPool = pool.length >= 3 ? pool : EXERCISES.filter((e) => targetMuscles.includes(e.muscle));
  const picked: ExerciseDefinition[] = [];
  const usedGroups = new Set<string>();

  for (const ex of finalPool) {
    if (picked.length >= count) break;
    if (usedGroups.has(ex.swapGroup)) continue;
    usedGroups.add(ex.swapGroup);
    picked.push(ex);
  }
  for (const ex of finalPool) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.id === ex.id)) picked.push(ex);
  }

  return {
    title: `${params.focus} Session`,
    focus: targetMuscles.slice(0, 3).join(" · "),
    estimatedMin: params.durationMin,
    coachNote:
      params.experience === "beginner"
        ? "Focus on clean slow reps and leave 2 reps in reserve on every set."
        : "Aim to add 1 rep or +2.5 kg whenever you hit the top of your rep range.",
    exercises: picked.map((ex) => ({
      exerciseId: ex.id,
      targetSets: params.durationMin <= 30 ? 2 : ex.defaultSets,
      targetReps: ex.defaultReps,
      restSec: ex.defaultRestSec,
    })),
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

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid workout request" }, { status: 400 });
  }

  const params = parsed.data;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(buildFallbackWorkout(params));
  }

  const validIds = new Set(EXERCISES.map((e) => e.id));
  const catalog = EXERCISES.map(
    (e) => `${e.id}: ${e.name} | muscle=${e.muscle} | equipment=${e.equipment}`
  ).join("\n");

  const instruction = [
    "You are an expert personal trainer building ONE custom gym session.",
    "STRICT RULE: Only select exerciseId values from the catalog below—do not invent IDs.",
    "Match the user's focus, time limit, equipment, experience level, and any notes (e.g. injuries/skips).",
    "Return ONLY valid JSON with this exact shape:",
    '{ "title": string, "focus": string, "estimatedMin": number, "coachNote": string, "exercises": [ { "exerciseId": string, "targetSets": number, "targetReps": string, "restSec": number, "reason": string } ] }',
    "",
    `Request: focus="${params.focus}", duration=${params.durationMin}min, equipment=${params.equipment}, experience=${params.experience}, notes="${params.notes || "none"}"`,
    "",
    "Allowed exercise catalog:",
    catalog,
  ].join("\n");

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: instruction }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
            maxOutputTokens: 1000,
            ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(buildFallbackWorkout(params));
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text) return NextResponse.json(buildFallbackWorkout(params));

    const ai = JSON.parse(text) as Partial<GeneratedWorkoutResponse>;
    const validExercises = (Array.isArray(ai.exercises) ? ai.exercises : [])
      .filter((e) => e && typeof e.exerciseId === "string" && validIds.has(e.exerciseId))
      .slice(0, 8)
      .map((e) => ({
        exerciseId: e.exerciseId,
        targetSets: Math.min(5, Math.max(1, Math.round(Number(e.targetSets) || 3))),
        targetReps: String(e.targetReps || "8-12").slice(0, 12),
        restSec: Math.min(240, Math.max(45, Math.round(Number(e.restSec) || 90))),
        reason: e.reason ? String(e.reason).slice(0, 140) : undefined,
      }));

    if (validExercises.length === 0) {
      return NextResponse.json(buildFallbackWorkout(params));
    }

    return NextResponse.json({
      title: String(ai.title || `${params.focus} Session`).slice(0, 48),
      focus: String(ai.focus || params.focus).slice(0, 60),
      estimatedMin: Math.min(
        120,
        Math.max(15, Math.round(Number(ai.estimatedMin) || params.durationMin))
      ),
      coachNote: String(
        ai.coachNote || "Keep reps controlled and stop 1–2 reps shy of failure."
      ).slice(0, 220),
      exercises: validExercises,
      source: "gemini",
    } satisfies GeneratedWorkoutResponse);
  } catch {
    return NextResponse.json(buildFallbackWorkout(params));
  }
}

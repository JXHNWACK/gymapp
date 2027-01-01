"use client";

import React, { useState } from "react";
import {
  Check,
  Loader2,
  Play,
  PlayCircle,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { getExerciseImage } from "@/lib/exercise-guides";
import { getExerciseById } from "@/lib/exercises";
import { formatDayName } from "@/lib/nutrition";
import { createId } from "@/lib/storage";
import { ExerciseDefinition, WorkoutPlanDay } from "@/lib/types";
import { ModalDialog } from "./ui";

interface GeneratedWorkout {
  title: string;
  focus: string;
  estimatedMin: number;
  coachNote: string;
  exercises: Array<{
    exerciseId: string;
    targetSets: number;
    targetReps: string;
    restSec: number;
    reason?: string;
  }>;
  source: "gemini" | "local";
}

interface AiWorkoutModalProps {
  open: boolean;
  onClose: () => void;
  defaultDayIdx: number;
  initialEquipment?: "full_gym" | "dumbbells" | "machines" | "bodyweight";
  initialExperience?: "beginner" | "intermediate";
  initialNotes?: string;
  onSaveToDay: (dayIdx: number, planDay: WorkoutPlanDay) => void;
  onStartNow: (planDay: WorkoutPlanDay) => void;
  onInspectExercise: (ex: ExerciseDefinition) => void;
}

const FOCUS_OPTIONS = [
  "Full Body",
  "Chest & Triceps",
  "Back & Biceps",
  "Legs & Glutes",
  "Shoulders & Arms",
  "Upper Body",
];

const EQUIP_OPTIONS = [
  { id: "full_gym", label: "Full Gym" },
  { id: "dumbbells", label: "Dumbbells" },
  { id: "machines", label: "Machines & Cables" },
  { id: "bodyweight", label: "Light / Home" },
] as const;

export function AiWorkoutModal({
  open,
  onClose,
  defaultDayIdx,
  initialEquipment = "full_gym",
  initialExperience = "beginner",
  initialNotes = "",
  onSaveToDay,
  onStartNow,
  onInspectExercise,
}: AiWorkoutModalProps) {
  const [focus, setFocus] = useState("Full Body");
  const [durationMin, setDurationMin] = useState(45);
  const [equipment, setEquipment] = useState<
    "full_gym" | "dumbbells" | "machines" | "bodyweight"
  >(initialEquipment);
  const [experience, setExperience] = useState<"beginner" | "intermediate">(
    initialExperience
  );
  const [notes, setNotes] = useState(initialNotes);
  const [targetDay, setTargetDay] = useState(defaultDayIdx);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedWorkout | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/generate-workout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          focus,
          durationMin,
          equipment,
          experience,
          notes: notes.trim() || undefined,
        }),
      });
      if (!res.ok) {
        setError("Couldn't create your workout just now. Please try again.");
        return;
      }
      const json = (await res.json()) as GeneratedWorkout;
      setResult(json);
    } catch {
      setError("Network hiccup—please try again.");
    } finally {
      setLoading(false);
    }
  }

  function toPlanDay(gen: GeneratedWorkout): WorkoutPlanDay {
    return {
      id: `ai-${targetDay}-${createId("d")}`,
      dayOfWeek: targetDay,
      label: gen.title,
      focus: gen.focus,
      isRest: false,
      estimatedMin: gen.estimatedMin,
      exercises: gen.exercises.map((e) => ({
        id: createId("pe"),
        exerciseId: e.exerciseId,
        targetSets: e.targetSets,
        targetReps: e.targetReps,
        restSec: e.restSec,
      })),
    };
  }

  function reset() {
    setResult(null);
    setError(null);
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="ai-workout-title"
      title="Build a Workout with AI"
      subtitle="Tell me what you want to train and I'll build it in seconds."
      maxWidthClass="max-w-lg"
      fullMobile
    >
      {!result ? (
        <div className="space-y-4">
          {/* 1. Focus */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-zinc-300">What do you want to train?</p>
            <div className="flex flex-wrap gap-1.5">
              {FOCUS_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFocus(opt)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    focus === opt
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/[0.18]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Equipment */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-zinc-300">What equipment do you have?</p>
            <div className="grid grid-cols-2 gap-1.5">
              {EQUIP_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEquipment(opt.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                    equipment === opt.id
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-white/[0.08] bg-white/[0.03] text-zinc-300"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Time & Level */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-zinc-300">How long?</p>
              <div className="grid grid-cols-3 gap-1">
                {[30, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDurationMin(m)}
                    className={`rounded-lg border py-1.5 font-mono text-xs transition-colors ${
                      durationMin === m
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                        : "border-white/[0.08] bg-white/[0.03] text-zinc-300"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-zinc-300">Experience</p>
              <div className="grid grid-cols-2 gap-1">
                {(["beginner", "intermediate"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setExperience(lvl)}
                    className={`rounded-lg border py-1.5 text-[11px] font-medium capitalize transition-colors ${
                      experience === lvl
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                        : "border-white/[0.08] bg-white/[0.03] text-zinc-300"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Optional Notes */}
          <div>
            <label htmlFor="ai-notes" className="mb-1 block text-xs text-zinc-400">
              Anything to avoid or include? (optional)
            </label>
            <input
              id="ai-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. skip barbell squats, focus on arms, sore lower back"
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void generate()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Building your session...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Create Session with AI
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-zinc-50">{result.title}</h2>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                ~{result.estimatedMin} min
              </span>
            </div>
            <p className="text-xs text-zinc-300">{result.coachNote}</p>
          </div>

          <ul className="space-y-2">
            {result.exercises.map((item, i) => {
              const def = getExerciseById(item.exerciseId);
              if (!def) return null;
              return (
                <li
                  key={`${item.exerciseId}_${i}`}
                  className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onInspectExercise(def)}
                    className="relative h-12 w-14 shrink-0 overflow-hidden rounded-lg border border-white/[0.1] bg-zinc-900"
                    aria-label={`View form guide for ${def.name}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getExerciseImage(def)}
                      alt={def.name}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <PlayCircle className="h-4 w-4 text-white drop-shadow" aria-hidden="true" />
                    </span>
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-zinc-100 truncate">
                      {i + 1}. {def.name}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {item.targetSets} sets × {item.targetReps} reps · {item.restSec}s rest
                    </p>
                    {item.reason && (
                      <p className="mt-0.5 text-[10px] text-zinc-500 truncate">
                        {item.reason}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Choose which day to save to */}
          <div className="space-y-1.5">
            <p className="text-[11px] text-zinc-400">Save to day:</p>
            <div className="grid grid-cols-7 gap-1">
              {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setTargetDay(d)}
                  className={`rounded-lg border py-1.5 font-mono text-[11px] font-medium transition-colors ${
                    targetDay === d
                      ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-200"
                      : "border-white/[0.08] bg-white/[0.02] text-zinc-400"
                  }`}
                >
                  {formatDayName(d).slice(0, 2)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                onSaveToDay(targetDay, toPlanDay(result));
                reset();
                onClose();
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Save to {formatDayName(targetDay)}
            </button>
            <button
              type="button"
              onClick={() => {
                const pd = toPlanDay(result);
                onStartNow(pd);
                reset();
                onClose();
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-4 py-3 text-sm font-medium text-zinc-100 hover:bg-white/[0.12]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Start Now
            </button>
          </div>

          <button
            type="button"
            onClick={reset}
            className="flex w-full items-center justify-center gap-1.5 py-1 text-xs text-zinc-400 hover:text-zinc-200"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Try different options
          </button>
        </div>
      )}
    </ModalDialog>
  );
}

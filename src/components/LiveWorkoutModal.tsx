"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Disc3,
  Pause,
  Play,
  PlayCircle,
  Plus,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { getExerciseImage } from "@/lib/exercise-guides";
import { getExerciseById, getSwapOptions } from "@/lib/exercises";
import {
  estimate1RM,
  formatWeightValue,
  toIsoDate,
  toKg,
} from "@/lib/nutrition";
import { createId } from "@/lib/storage";
import {
  ExerciseDefinition,
  LoggedExercise,
  LoggedSet,
  MuscleGroup,
  WeightUnit,
  WorkoutPlanDay,
  WorkoutSessionLog,
} from "@/lib/types";
import { ExerciseGuideModal } from "./ExerciseGuideModal";
import { ExercisePickerModal } from "./ExercisePickerModal";
import { PlateCalculatorModal } from "./PlateCalculatorModal";
import { ModalDialog } from "./ui";

interface LiveWorkoutModalProps {
  open: boolean;
  onClose: () => void;
  planDay?: WorkoutPlanDay;
  sessions: WorkoutSessionLog[];
  customExercises?: ExerciseDefinition[];
  exerciseNotes?: Record<string, string>;
  onSaveExerciseNote?: (exerciseId: string, note: string) => void;
  unit: WeightUnit;
  onFinishSession: (session: WorkoutSessionLog) => void;
}

function getPreviousBest(exerciseId: string, sessions: WorkoutSessionLog[]) {
  const sorted = [...sessions].sort((a, b) => b.date.localeCompare(a.date));
  let allTime1RM = 0;
  let lastSets: LoggedSet[] = [];

  for (const sess of sorted) {
    const match = sess.exercises.find((e) => e.exerciseId === exerciseId);
    if (!match) continue;
    const working = match.sets.filter((s) => s.completed && s.type !== "warmup");
    if (lastSets.length === 0 && working.length > 0) {
      lastSets = working;
    }
    for (const s of working) {
      const est = estimate1RM(s.weightKg, s.reps);
      if (est > allTime1RM) allTime1RM = est;
    }
  }
  return { allTime1RM, lastSets };
}

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.16);
  } catch {
    // Ignore autoplay errors
  }
}

export function LiveWorkoutModal({
  open,
  onClose,
  planDay,
  sessions,
  customExercises = [],
  exerciseNotes = {},
  onSaveExerciseNote,
  unit,
  onFinishSession,
}: LiveWorkoutModalProps) {
  const [title, setTitle] = useState("Workout Session");
  const [exercises, setExercises] = useState<LoggedExercise[]>([]);
  const [notes, setNotes] = useState("");
  const [startedAt, setStartedAt] = useState<string>("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSec, setRestSec] = useState(0);
  const [restRunning, setRestRunning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [swapTargetId, setSwapTargetId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMuscle, setPickerMuscle] = useState<MuscleGroup | "All">("All");
  const [pickerKey, setPickerKey] = useState(0);
  const [prToast, setPrToast] = useState<string | null>(null);
  const [targetRepsMap, setTargetRepsMap] = useState<Record<string, string>>({});
  const [guideExercise, setGuideExercise] = useState<ExerciseDefinition | null>(null);
  const [plateCalcWeight, setPlateCalcWeight] = useState<number | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      initializedRef.current = false;
      return;
    }
    if (initializedRef.current) return;
    initializedRef.current = true;

    const nowIso = new Date().toISOString();
    setStartedAt(nowIso);
    setElapsedSec(0);
    setRestSec(0);
    setRestRunning(false);
    setNotes("");
    setSwapTargetId(null);
    setTitle(planDay?.label && !planDay.isRest ? planDay.label : "Freestyle Session");

    const repTargets: Record<string, string> = {};
    const seedList: LoggedExercise[] =
      planDay && planDay.exercises.length > 0
        ? planDay.exercises.map((pe) => {
            const def = getExerciseById(pe.exerciseId, customExercises);
            repTargets[pe.exerciseId] = pe.targetReps || def?.defaultReps || "8-12";
            // Keep inputs genuinely blank — previous session appears as subtle placeholders only!
            const sets: LoggedSet[] = Array.from({ length: pe.targetSets }, (_, i) => ({
              id: createId("set"),
              setNumber: i + 1,
              weightKg: 0,
              reps: 0,
              rir: undefined,
              type: "working",
              completed: false,
            }));
            return {
              id: createId("lex"),
              exerciseId: pe.exerciseId,
              name: def?.name ?? "Exercise",
              muscle: def?.muscle ?? "Full Body",
              supersetGroup: pe.supersetGroup,
              sets,
            };
          })
        : [];

    setTargetRepsMap(repTargets);
    setExercises(seedList);
  }, [open, planDay, sessions, customExercises]);

  // Session stopwatch
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [open]);

  // Rest timer countdown
  useEffect(() => {
    if (!restRunning || restSec <= 0) return;
    const t = setInterval(() => {
      setRestSec((s) => {
        if (s <= 1) {
          setRestRunning(false);
          if (!muted) playBeep();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [restRunning, restSec, muted]);

  const historical1RMs = useMemo(() => {
    const map = new Map<string, number>();
    for (const sess of sessions) {
      for (const ex of sess.exercises) {
        for (const s of ex.sets) {
          if (!s.completed || s.type === "warmup") continue;
          const est = estimate1RM(s.weightKg, s.reps);
          if (est > (map.get(ex.exerciseId) ?? 0)) map.set(ex.exerciseId, est);
        }
      }
    }
    return map;
  }, [sessions]);

  function startRest(seconds: number) {
    setRestSec(seconds);
    setRestRunning(true);
  }

  function updateSet(
    lexId: string,
    setId: string,
    patch: Partial<LoggedSet>,
    restDefault = 90
  ) {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== lexId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => {
            if (s.id !== setId) return s;
            const next = { ...s, ...patch };
            if (patch.completed === true && !s.completed) {
              startRest(restDefault);
              const bestBefore = historical1RMs.get(ex.exerciseId) ?? 0;
              const est = estimate1RM(next.weightKg, next.reps);
              if (
                next.type !== "warmup" &&
                next.weightKg > 0 &&
                next.reps > 0 &&
                est > bestBefore &&
                bestBefore > 0
              ) {
                setPrToast(`New PR — ${ex.name} (est. 1RM ${formatWeightValue(est, unit)} ${unit})`);
                setTimeout(() => setPrToast(null), 3500);
              }
            }
            return next;
          }),
        };
      })
    );
  }

  function addSet(lexId: string) {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== lexId) return ex;
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: createId("set"),
              setNumber: ex.sets.length + 1,
              weightKg: 0,
              reps: 0,
              rir: undefined,
              type: "working",
              completed: false,
            },
          ],
        };
      })
    );
  }

  function addWarmupSets(lexId: string, def?: ExerciseDefinition) {
    const round25 = (w: number) =>
      Math.max(def?.equipment === "Barbell" ? 20 : 5, Math.round(w / 2.5) * 2.5);
    const exObj = exercises.find((e) => e.id === lexId);
    const enteredWeight = exObj?.sets.find((s) => s.type !== "warmup" && s.weightKg > 0)?.weightKg;
    const prevBestWeight = exObj
      ? getPreviousBest(exObj.exerciseId, sessions).lastSets[0]?.weightKg
      : undefined;
    const targetKg = enteredWeight ?? prevBestWeight;
    if (!targetKg || targetKg <= 0) {
      setPrToast("Enter a working weight first so warm-ups match your lift.");
      setTimeout(() => setPrToast(null), 2600);
      return;
    }
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== lexId) return ex;
        const warmups: LoggedSet[] = [
          {
            id: createId("set"),
            setNumber: 0,
            weightKg: def?.equipment === "Barbell" ? 20 : round25(targetKg * 0.4),
            reps: 10,
            type: "warmup",
            completed: false,
          },
          {
            id: createId("set"),
            setNumber: 0,
            weightKg: round25(targetKg * 0.65),
            reps: 5,
            type: "warmup",
            completed: false,
          },
        ];
        const merged = [...warmups, ...ex.sets].map((s, idx) => ({
          ...s,
          setNumber: idx + 1,
        }));
        return { ...ex, sets: merged };
      })
    );
  }

  function removeSet(lexId: string, setId: string) {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== lexId) return ex;
        const filtered = ex.sets
          .filter((s) => s.id !== setId)
          .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
        return { ...ex, sets: filtered };
      })
    );
  }

  function swapExercise(lexId: string, newExerciseId: string) {
    const def = getExerciseById(newExerciseId, customExercises);
    if (!def) return;
    setTargetRepsMap((prev) => ({ ...prev, [def.id]: def.defaultReps }));
    setExercises((list) =>
      list.map((ex) => {
        if (ex.id !== lexId) return ex;
        return {
          ...ex,
          exerciseId: def.id,
          name: def.name,
          muscle: def.muscle,
          sets: ex.sets.map((s) => ({
            ...s,
            weightKg: 0,
            reps: 0,
            rir: undefined,
            completed: false,
          })),
        };
      })
    );
    setSwapTargetId(null);
  }

  function addExerciseByDef(def: ExerciseDefinition) {
    setTargetRepsMap((prev) => ({ ...prev, [def.id]: def.defaultReps }));
    setExercises((list) => [
      ...list,
      {
        id: createId("lex"),
        exerciseId: def.id,
        name: def.name,
        muscle: def.muscle,
        sets: Array.from({ length: def.defaultSets }, (_, i) => ({
          id: createId("set"),
          setNumber: i + 1,
          weightKg: 0,
          reps: 0,
          rir: undefined,
          type: "working",
          completed: false,
        })),
      },
    ]);
  }

  function handleFinish() {
    let totalVolumeKg = 0;
    let prCount = 0;
    const cleanedExercises = exercises.map((ex) => {
      const bestBefore = historical1RMs.get(ex.exerciseId) ?? 0;
      let hitPr = false;
      if (ex.sets.some((s) => s.completed && s.type !== "warmup" && s.weightKg > 0 && s.reps > 0)) {
        for (const s of ex.sets) {
          if (!s.completed || s.type === "warmup" || s.weightKg <= 0 || s.reps <= 0) continue;
          totalVolumeKg += s.weightKg * s.reps;
          if (estimate1RM(s.weightKg, s.reps) > bestBefore) hitPr = true;
        }
        if (hitPr) prCount += 1;
      }
      return ex;
    });

    const session: WorkoutSessionLog = {
      id: createId("sess"),
      date: toIsoDate(),
      planDayId: planDay?.id,
      title: title.trim() || "Workout Session",
      startedAt: startedAt || new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      durationMin: Math.max(1, Math.round(elapsedSec / 60)),
      exercises: cleanedExercises,
      notes: notes.trim() || undefined,
      totalVolumeKg: Math.round(totalVolumeKg),
      prCount,
    };
    onFinishSession(session);
    onClose();
  }

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");
  const completedCount = exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0
  );
  const totalSetsCount = exercises.reduce((sum, ex) => sum + ex.sets.length, 0);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="live-workout-title"
      title={title}
      subtitle={`Elapsed ${mm}:${ss} · ${completedCount}/${totalSetsCount} sets done`}
      maxWidthClass="max-w-2xl"
      fullMobile
      lightDismiss={false}
    >
      <div className="space-y-4">
        {/* PR Toast */}
        {prToast && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-200">
            <Trophy className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
            {prToast}
          </div>
        )}

        {/* Session Title + Rest Timer */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/40 p-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Workout session title"
            className="min-w-0 flex-1 rounded-lg bg-transparent text-sm font-semibold text-zinc-100 focus:outline-none"
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setPlateCalcWeight(
                  exercises[0]?.sets[0]?.weightKg
                    ? formatWeightValue(exercises[0].sets[0].weightKg, unit)
                    : unit === "lb"
                    ? 135
                    : 60
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.1] mr-1"
            >
              <Disc3 className="h-3 w-3 text-sky-400" aria-hidden="true" />
              Plates
            </button>
            <Timer className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span className="font-mono text-sm font-semibold text-zinc-100 tabular-nums min-w-[44px]">
              {String(Math.floor(restSec / 60)).padStart(1, "0")}:
              {String(restSec % 60).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={() => setRestRunning((r) => (restSec > 0 ? !r : false))}
              aria-label={restRunning ? "Pause rest timer" : "Start rest timer"}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.05] text-zinc-200"
            >
              {restRunning ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => startRest(restSec + 15)}
              className="rounded-lg border border-white/[0.08] bg-white/[0.05] px-2 py-1 font-mono text-[11px] text-zinc-300"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute timer chime" : "Mute timer chime"}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.07]"
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Exercise Cards — or ultra-premium visual picker prompt when empty */}
        {exercises.length === 0 ? (
          <section className="surface-card overflow-hidden rounded-2xl border-emerald-500/20 p-5 text-center space-y-4">
            <div className="mx-auto grid max-w-xs grid-cols-3 gap-2">
              {["ex-bench-barbell", "ex-lat-pulldown", "ex-back-squat"].map((id) => (
                <div
                  key={id}
                  className="aspect-[4/3] overflow-hidden rounded-xl border border-white/[0.1] bg-zinc-900"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/exercises/${id}/0.jpg`}
                    alt=""
                    className="h-full w-full object-cover opacity-85"
                  />
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-50">
                Add exercises to start logging
              </p>
              <p className="text-xs text-zinc-400">
                Browse with real form photos &amp; videos. Sets start blank — zero pre-filled weights.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {(["Chest", "Back", "Shoulders", "Quads", "Hamstrings", "Biceps"] as MuscleGroup[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setPickerMuscle(m);
                    setPickerKey((k) => k + 1);
                    setPickerOpen(true);
                  }}
                  className="rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-zinc-200 hover:border-emerald-500/40 hover:text-emerald-200"
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setPickerMuscle("All");
                setPickerKey((k) => k + 1);
                setPickerOpen(true);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Browse Exercises (with Photos)
            </button>
          </section>
        ) : (
        <div className="space-y-3">
          {exercises.map((ex) => {
            const def = getExerciseById(ex.exerciseId, customExercises);
            const swapOptions = getSwapOptions(ex.exerciseId);
            const prev = getPreviousBest(ex.exerciseId, sessions);
            const lastStr =
              prev.lastSets.length > 0
                ? `${formatWeightValue(prev.lastSets[0].weightKg, unit)} ${unit} × ${prev.lastSets[0].reps}`
                : "First log";

            // Smart progressive overload suggestion (double progression)
            const targetRangeMatch = (def?.defaultReps ?? "8-12").match(/(\d+)\s*-\s*(\d+)/);
            const minRep = targetRangeMatch ? Number(targetRangeMatch[1]) : 8;
            const maxRep = targetRangeMatch ? Number(targetRangeMatch[2]) : 12;
            const bestPrev = prev.lastSets[0];
            const overload = bestPrev
              ? bestPrev.reps >= maxRep
                ? {
                    weightKg: bestPrev.weightKg + (def?.equipment === "Barbell" ? 2.5 : 2),
                    reps: minRep,
                    label: `Goal: ${formatWeightValue(
                      bestPrev.weightKg + (def?.equipment === "Barbell" ? 2.5 : 2),
                      unit
                    )} ${unit} × ${minRep} (+weight)`,
                  }
                : {
                    weightKg: bestPrev.weightKg,
                    reps: bestPrev.reps + 1,
                    label: `Goal: ${formatWeightValue(bestPrev.weightKg, unit)} ${unit} × ${
                      bestPrev.reps + 1
                    } (+1 rep)`,
                  }
              : null;

            return (
              <section key={ex.id} className="surface-card rounded-2xl p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {def && (
                      <button
                        type="button"
                        onClick={() => setGuideExercise(def)}
                        aria-label={`How to do ${ex.name}`}
                        className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/[0.12] bg-zinc-900"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getExerciseImage(def)}
                          alt={ex.name}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                          <PlayCircle className="h-4 w-4 text-white drop-shadow" aria-hidden="true" />
                        </span>
                      </button>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ex.supersetGroup && (
                          <span className="rounded bg-violet-500/20 border border-violet-500/35 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-violet-200">
                            {ex.supersetGroup}
                            {exercises
                              .filter((item) => item.supersetGroup === ex.supersetGroup)
                              .findIndex((item) => item.id === ex.id) + 1}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => def && setGuideExercise(def)}
                          className="text-left text-sm font-semibold text-zinc-100 hover:text-emerald-300 transition-colors"
                        >
                          {ex.name}
                        </button>
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        {ex.muscle} · Last: <span className="font-mono text-zinc-300">{lastStr}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {def?.equipment === "Barbell" && (
                      <button
                        type="button"
                        onClick={() =>
                          setPlateCalcWeight(
                            formatWeightValue(ex.sets[0]?.weightKg ?? 60, unit)
                          )
                        }
                        aria-label={`Plate calculator for ${ex.name}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-sky-400 hover:bg-white/[0.08]"
                      >
                        <Disc3 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {swapOptions.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSwapTargetId(swapTargetId === ex.id ? null : ex.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/[0.08]"
                      >
                        <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                        Swap
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setExercises((list) => list.filter((item) => item.id !== ex.id))
                      }
                      aria-label={`Remove ${ex.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {onSaveExerciseNote && (
                  <input
                    type="text"
                    defaultValue={exerciseNotes[ex.exerciseId] ?? ""}
                    onBlur={(e) => onSaveExerciseNote(ex.exerciseId, e.target.value.trim())}
                    placeholder="Pinned gym note (e.g. Seat 4, pin 7)..."
                    aria-label={`Pinned note for ${ex.name}`}
                    className="w-full rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5 text-[11px] text-sky-200 placeholder:text-zinc-600 focus:border-sky-500/50 focus:outline-none"
                  />
                )}

                {overload && (
                  <button
                    type="button"
                    onClick={() =>
                      setExercises((list) =>
                        list.map((item) =>
                          item.id === ex.id
                            ? {
                                ...item,
                                sets: item.sets.map((st) =>
                                  st.completed
                                    ? st
                                    : { ...st, weightKg: overload.weightKg, reps: overload.reps }
                                ),
                              }
                            : item
                        )
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.08] px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/15"
                  >
                    <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {overload.label}
                    <span className="text-[10px] text-emerald-400/75">· tap to fill</span>
                  </button>
                )}

                {swapTargetId === ex.id && (
                  <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-2.5 space-y-1.5">
                    <p className="text-[11px] font-medium text-sky-300">
                      Machine taken? Pick a swap:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {swapOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => swapExercise(ex.id, opt.id)}
                          className="rounded-lg border border-white/[0.1] bg-black/40 px-2.5 py-1 text-[11px] text-zinc-200 hover:border-emerald-500/40"
                        >
                          {opt.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-[1.75rem_1fr_1fr_2.85rem_2.5rem] items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500 px-1">
                  <span>Set</span>
                  <span>{unit}</span>
                  <span>Reps</span>
                  <span>RIR</span>
                  <span className="text-right">Done</span>
                </div>

                <div className="space-y-1.5">
                  {ex.sets.map((s, sIdx) => {
                    const prevSet =
                      prev.lastSets[sIdx] ?? prev.lastSets[prev.lastSets.length - 1];
                    const prevW = prevSet ? formatWeightValue(prevSet.weightKg, unit) : null;
                    const targetRepHint = targetRepsMap[ex.exerciseId] ?? def?.defaultReps ?? "8-12";
                    return (
                    <div
                      key={s.id}
                      className={`grid grid-cols-[1.75rem_1fr_1fr_2.85rem_2.5rem] items-center gap-1.5 rounded-xl px-1 py-1 transition-colors ${
                        s.completed ? "bg-emerald-500/10" : "bg-white/[0.02]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateSet(ex.id, s.id, {
                            type:
                              s.type === "working"
                                ? "warmup"
                                : s.type === "warmup"
                                ? "failure"
                                : "working",
                          })
                        }
                        title="Tap to cycle set type (Working / Warm-up / Failure)"
                        className={`font-mono text-xs font-semibold ${
                          s.type === "warmup"
                            ? "text-amber-300"
                            : s.type === "failure"
                            ? "text-rose-300"
                            : "text-zinc-400"
                        }`}
                      >
                        {s.type === "warmup" ? "W" : s.type === "failure" ? "F" : s.setNumber}
                      </button>

                      <input
                        type="number"
                        step="0.5"
                        inputMode="decimal"
                        aria-label={`Set ${s.setNumber} weight in ${unit}`}
                        value={s.weightKg > 0 ? formatWeightValue(s.weightKg, unit) : ""}
                        placeholder={prevW !== null ? String(prevW) : "—"}
                        onChange={(e) =>
                          updateSet(ex.id, s.id, {
                            weightKg: e.target.value === "" ? 0 : toKg(parseFloat(e.target.value) || 0, unit),
                          })
                        }
                        className="w-full rounded-lg border border-white/[0.08] bg-black/45 px-2 py-1.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 tabular-nums focus:border-emerald-500/60 focus:outline-none"
                      />

                      <input
                        type="number"
                        inputMode="numeric"
                        aria-label={`Set ${s.setNumber} reps`}
                        value={s.reps > 0 ? s.reps : ""}
                        placeholder={prevSet ? String(prevSet.reps) : targetRepHint}
                        onChange={(e) =>
                          updateSet(ex.id, s.id, {
                            reps: e.target.value === "" ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0),
                          })
                        }
                        className="w-full rounded-lg border border-white/[0.08] bg-black/45 px-2 py-1.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 tabular-nums focus:border-emerald-500/60 focus:outline-none"
                      />

                      <input
                        type="number"
                        min="0"
                        max="5"
                        inputMode="numeric"
                        aria-label={`Set ${s.setNumber} RIR`}
                        value={s.rir ?? ""}
                        onChange={(e) =>
                          updateSet(ex.id, s.id, {
                            rir: e.target.value === "" ? undefined : Number(e.target.value),
                          })
                        }
                        placeholder="—"
                        className="w-full rounded-lg border border-white/[0.08] bg-black/45 px-1.5 py-1.5 font-mono text-xs text-zinc-300 placeholder:text-zinc-600 tabular-nums text-center focus:border-emerald-500/60 focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          updateSet(
                            ex.id,
                            s.id,
                            { completed: !s.completed },
                            def?.defaultRestSec ?? 90
                          )
                        }
                        aria-label={s.completed ? "Mark set incomplete" : "Complete set"}
                        className={`inline-flex h-8 w-8 ml-auto items-center justify-center rounded-lg border transition-colors ${
                          s.completed
                            ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                            : "border-white/[0.12] bg-white/[0.04] text-zinc-400 hover:border-emerald-500/40"
                        }`}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => addSet(ex.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add set
                    </button>
                    <button
                      type="button"
                      onClick={() => addWarmupSets(ex.id, def)}
                      className="text-[11px] font-medium text-amber-300/90 hover:text-amber-200"
                    >
                      + Warm-up
                    </button>
                  </div>
                  {ex.sets.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        removeSet(ex.id, ex.sets[ex.sets.length - 1].id)
                      }
                      className="text-[11px] text-zinc-500 hover:text-zinc-300"
                    >
                      Remove last set
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
        )}

        {/* Visual Add Exercise Button */}
        {exercises.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setPickerMuscle("All");
              setPickerKey((k) => k + 1);
              setPickerOpen(true);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.14] bg-white/[0.025] px-4 py-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-emerald-500/45 hover:bg-emerald-500/[0.06] hover:text-emerald-200"
          >
            <Plus className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Add Exercise (with Photos &amp; Videos)
          </button>
        )}

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Session notes (sleep, energy, form cues for next week)..."
          className="w-full rounded-xl border border-white/[0.08] bg-black/40 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
        />

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/[0.09] bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.08]"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={handleFinish}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Finish &amp; Save to Diary
          </button>
        </div>
      </div>
      <ExerciseGuideModal
        exercise={guideExercise}
        onClose={() => setGuideExercise(null)}
      />

      <ExercisePickerModal
        key={pickerKey}
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add Exercise"
        customExercises={customExercises}
        addedIds={exercises.map((e) => e.exerciseId)}
        initialMuscle={pickerMuscle}
        onPickExercise={addExerciseByDef}
        onInspectExercise={(ex) => setGuideExercise(ex)}
      />

      <PlateCalculatorModal
        key={plateCalcWeight ?? "closed"}
        open={plateCalcWeight !== null}
        onClose={() => setPlateCalcWeight(null)}
        initialWeight={plateCalcWeight ?? 60}
        unit={unit}
      />
    </ModalDialog>
  );
}

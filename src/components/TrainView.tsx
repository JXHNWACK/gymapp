"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  Camera,
  Check,
  Copy,
  Download,
  History,
  Pencil,
  Play,
  PlayCircle,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
} from "lucide-react";
import { getExerciseImage, PLAN_TEMPLATES } from "@/lib/exercise-guides";
import {
  createEmptyPlan,
  createStarterPlan,
  EXERCISES,
  getExerciseById,
} from "@/lib/exercises";
import {
  estimate1RM,
  formatDayName,
  formatShortDate,
  formatWeight,
  formatWeightValue,
  getDayIndexMondayFirst,
  toIsoDate,
  toKg,
} from "@/lib/nutrition";
import { createId } from "@/lib/storage";
import {
  EquipmentType,
  ExerciseDefinition,
  MuscleGroup,
  UserData,
  WorkoutPlanDay,
  WorkoutSessionLog,
} from "@/lib/types";
import { AiWorkoutModal } from "./AiWorkoutModal";
import { ProgressLineChart } from "./Charts";
import { ExerciseGuideModal } from "./ExerciseGuideModal";
import { ExercisePickerModal } from "./ExercisePickerModal";
import { MuscleHeatmap } from "./MuscleHeatmap";
import { RecapCardModal } from "./RecapCardModal";
import { ModalDialog } from "./ui";

interface TrainViewProps {
  user: UserData;
  onUpdatePlan: (plan: WorkoutPlanDay[]) => void;
  onStartWorkout: (planDay?: WorkoutPlanDay) => void;
  onUpdateSession: (session: WorkoutSessionLog) => void;
  onDeleteSession: (sessionId: string) => void;
  onAddCustomExercise: (ex: ExerciseDefinition) => void;
  onOpenProgressPhotos?: () => void;
}

const PLAN_BEST_FOR: Record<string, string> = {
  full_body: "Busy or starting out",
  upper_lower: "Balanced lifting & rest",
  ppl: "Max muscle growth",
};

export function TrainView({
  user,
  onUpdatePlan,
  onStartWorkout,
  onUpdateSession,
  onDeleteSession,
  onAddCustomExercise,
  onOpenProgressPhotos,
}: TrainViewProps) {
  const todayIdx = getDayIndexMondayFirst(toIsoDate());
  const [subTab, setSubTab] = useState<"plan" | "diary" | "progress">("plan");
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(todayIdx);
  const [showPlanPicker, setShowPlanPicker] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [diaryQuery, setDiaryQuery] = useState("");
  const [selectedExId, setSelectedExId] = useState("ex-bench-barbell");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerKey, setPickerKey] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [guideExercise, setGuideExercise] = useState<ExerciseDefinition | null>(null);
  const [recapOpen, setRecapOpen] = useState(false);

  // Custom exercise modal state
  const [customExOpen, setCustomExOpen] = useState(false);
  const [ceName, setCeName] = useState("");
  const [ceMuscle, setCeMuscle] = useState<MuscleGroup>("Chest");
  const [ceEquip, setCeEquip] = useState<EquipmentType>("Machine");
  const [ceSets, setCeSets] = useState("3");
  const [ceReps, setCeReps] = useState("8-12");

  // Edit past workout diary modal state
  const [editingSession, setEditingSession] = useState<WorkoutSessionLog | null>(null);

  const customExercises = useMemo(
    () => user.customExercises ?? [],
    [user.customExercises]
  );
  const allExercises = useMemo(
    () => [...customExercises, ...EXERCISES],
    [customExercises]
  );

  const unit = user.profile.unit;
  const hasAnyPlannedWorkout = useMemo(
    () => user.plan.some((d) => !d.isRest && d.exercises.length > 0),
    [user.plan]
  );

  const selectedDay =
    user.plan.find((d) => d.dayOfWeek === selectedDayIdx) ?? user.plan[0];

  const activeTemplateId = useMemo(() => {
    const firstId = user.plan[0]?.id ?? "";
    if (firstId.startsWith("fb-")) return "full_body";
    if (firstId.startsWith("ul-")) return "upper_lower";
    if (firstId.startsWith("ppl-")) return "ppl";
    return null;
  }, [user.plan]);

  const sortedSessions = useMemo(
    () => [...user.sessions].sort((a, b) => b.date.localeCompare(a.date)),
    [user.sessions]
  );

  const filteredSessions = useMemo(() => {
    const q = diaryQuery.trim().toLowerCase();
    if (!q) return sortedSessions;
    return sortedSessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.exercises.some(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.muscle.toLowerCase().includes(q)
        )
    );
  }, [diaryQuery, sortedSessions]);

  const liftHistory = useMemo(() => {
    const points: Array<{ label: string; value: number; note: string }> = [];
    const asc = [...user.sessions].sort((a, b) => a.date.localeCompare(b.date));
    for (const s of asc) {
      const match = s.exercises.find((e) => e.exerciseId === selectedExId);
      if (!match) continue;
      let best = 0;
      let note = "";
      for (const st of match.sets) {
        if (!st.completed || st.type === "warmup") continue;
        const est = estimate1RM(st.weightKg, st.reps);
        if (est > best) {
          best = est;
          note = `${formatWeightValue(st.weightKg, unit)} ${unit} × ${st.reps}`;
        }
      }
      if (best > 0) {
        points.push({
          label: s.date.slice(5),
          value: unit === "lb" ? best * 2.20462 : best,
          note,
        });
      }
    }
    return points;
  }, [user.sessions, selectedExId, unit]);

  const prBoard = useMemo(() => {
    const map = new Map<
      string,
      { name: string; muscle: string; best1RM: number; topWeight: number; reps: number; date: string }
    >();
    for (const s of user.sessions) {
      for (const ex of s.exercises) {
        for (const st of ex.sets) {
          if (!st.completed || st.type === "warmup") continue;
          const est = estimate1RM(st.weightKg, st.reps);
          const prev = map.get(ex.exerciseId);
          if (!prev || est > prev.best1RM) {
            map.set(ex.exerciseId, {
              name: ex.name,
              muscle: ex.muscle,
              best1RM: est,
              topWeight: st.weightKg,
              reps: st.reps,
              date: s.date,
            });
          }
        }
      }
    }
    return [...map.values()].sort((a, b) => b.best1RM - a.best1RM);
  }, [user.sessions]);

  function saveAiDay(dayIdx: number, planDay: WorkoutPlanDay) {
    onUpdatePlan(user.plan.map((d) => (d.dayOfWeek === dayIdx ? planDay : d)));
    setSelectedDayIdx(dayIdx);
    setShowPlanPicker(false);
  }

  function addExToDay(dayId: string, def: ExerciseDefinition) {
    onUpdatePlan(
      user.plan.map((d) =>
        d.id === dayId
          ? {
              ...d,
              isRest: false,
              label:
                d.label === "Unplanned" || d.label.startsWith("Rest")
                  ? "Custom Session"
                  : d.label,
              focus: d.focus.startsWith("Tap Build") ? "Custom mix" : d.focus,
              estimatedMin: Math.max(25, (d.exercises.length + 1) * 10),
              exercises: [
                ...d.exercises,
                {
                  id: createId("pe"),
                  exerciseId: def.id,
                  targetSets: def.defaultSets,
                  targetReps: def.defaultReps,
                  restSec: def.defaultRestSec,
                },
              ],
            }
          : d
      )
    );
  }

  function removeExFromDay(dayId: string, peId: string) {
    onUpdatePlan(
      user.plan.map((d) => {
        if (d.id !== dayId) return d;
        const next = d.exercises.filter((e) => e.id !== peId);
        return {
          ...d,
          exercises: next,
          isRest: next.length === 0,
          label: next.length === 0 ? "Unplanned" : d.label,
        };
      })
    );
  }

  async function copySplitCode() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(user.plan, null, 2));
      setShareFeedback("Copied! Send this text to a friend.");
    } catch {
      setShareFeedback("Select and copy the text box below.");
    }
  }

  function importSplit() {
    try {
      const parsed = JSON.parse(importText) as WorkoutPlanDay[];
      if (!Array.isArray(parsed) || parsed.length !== 7) {
        setShareFeedback("Invalid plan — expected a 7-day JSON export.");
        return;
      }
      onUpdatePlan(parsed);
      setShareFeedback("Plan loaded!");
      setImportText("");
      setTimeout(() => setShareOpen(false), 700);
    } catch {
      setShareFeedback("Could not read that JSON.");
    }
  }

  const coverSrc =
    selectedDay && /leg|lower|squat/i.test(selectedDay.label)
      ? "/images/split-legs.jpg"
      : selectedDay && /push|upper|chest|shoulder/i.test(selectedDay.label)
      ? "/images/split-push.jpg"
      : "/images/hero-gym.jpg";

  return (
    <div className="space-y-5 fade-up">
      {/* Calm Header */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            Train
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            {hasAnyPlannedWorkout
              ? "Tap any day to lift, or let AI build a new session."
              : "Start clean — build a session with AI or start lifting right away."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAiModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Build with AI
        </button>
      </header>

      {/* Simple 3-Tab Switcher */}
      <div className="grid grid-cols-3 rounded-xl border border-white/[0.08] bg-surface p-1">
        {(
          [
            { id: "plan", label: "Workouts", icon: Calendar },
            { id: "diary", label: "Lift Diary", icon: History },
            { id: "progress", label: "Progress", icon: Trophy },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                subTab === t.id
                  ? "bg-white/[0.11] text-zinc-50"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === "plan" ? (
        !hasAnyPlannedWorkout && !showPlanPicker ? (
          /* ULTRA-CLEAN EMPTY STATE */
          <div className="space-y-4">
            <section className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hero-gym.jpg"
                alt="Build your gym session"
                className="absolute inset-0 h-full w-full object-cover opacity-50"
              />
              <div className="relative bg-gradient-to-t from-[#09090b] via-[#09090b]/80 to-[#09090b]/45 p-6 sm:p-7 space-y-5">
                <div className="max-w-md space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    No workout set up yet
                  </span>
                  <h2 className="text-2xl font-semibold tracking-tight text-zinc-50">
                    What do you want to train?
                  </h2>
                  <p className="text-sm leading-relaxed text-zinc-300">
                    Tell AI what muscles, equipment, and time you have—it builds your workout with form demos in seconds.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setAiModalOpen(true)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Build a Session with AI
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartWorkout(undefined)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.16] bg-black/55 px-5 py-3.5 text-sm font-medium text-zinc-100 backdrop-blur hover:bg-black/75"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Start Empty Session
                  </button>
                </div>
              </div>
            </section>

            {/* Grade-A Manual Builder + Starter Plans with Real Photos */}
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setPickerKey((k) => k + 1);
                  setPickerOpen(true);
                }}
                className="surface-card group overflow-hidden rounded-2xl p-4 text-left transition-colors hover:border-emerald-500/40"
              >
                <div className="mb-3 grid grid-cols-3 gap-1.5">
                  {["ex-bench-barbell", "ex-lat-pulldown", "ex-back-squat"].map((id) => (
                    <div
                      key={id}
                      className="aspect-[4/3] overflow-hidden rounded-lg border border-white/[0.1] bg-zinc-900"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/exercises/${id}/0.jpg`}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-zinc-100">Build it yourself</p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Visual picker with form photos &amp; videos
                    </p>
                  </div>
                  <Plus className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setShowPlanPicker(true)}
                className="surface-card group overflow-hidden rounded-2xl p-4 text-left transition-colors hover:border-sky-500/40"
              >
                <div className="mb-3 grid grid-cols-2 gap-1.5">
                  <div className="aspect-[4/3] overflow-hidden rounded-lg border border-white/[0.1] bg-zinc-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/split-push.jpg"
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="aspect-[4/3] overflow-hidden rounded-lg border border-white/[0.1] bg-zinc-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/split-legs.jpg"
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-zinc-100">Pick a starter plan</p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      3, 4, or 5-day splits · blank weights
                    </p>
                  </div>
                  <Calendar className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
                </div>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setShareFeedback(null);
                setShareOpen(true);
              }}
              className="surface-card flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:border-white/[0.18]"
            >
              <div>
                <p className="text-xs font-semibold text-zinc-200">Import a friend&apos;s plan</p>
                <p className="text-[11px] text-zinc-500">
                  Paste a shared workout split code
                </p>
              </div>
              <Copy className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compact controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-zinc-400">Tap a day to view or start:</p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowPlanPicker((v) => !v)}
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  {showPlanPicker ? "Hide templates" : "Templates"}
                </button>
                {hasAnyPlannedWorkout && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdatePlan(createEmptyPlan());
                      setShowPlanPicker(false);
                      setIsEditing(false);
                    }}
                    className="text-xs text-zinc-500 hover:text-rose-300"
                  >
                    Clear plan
                  </button>
                )}
              </div>
            </div>

            {/* Visual Plan Template Picker */}
            {showPlanPicker && (
              <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-black/30 p-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-zinc-100">
                    Ready-made starter plans
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowPlanPicker(false)}
                    className="text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    Close
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {PLAN_TEMPLATES.map((tpl) => {
                    const active = activeTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          onUpdatePlan(createStarterPlan(tpl.id));
                          setShowPlanPicker(false);
                        }}
                        className={`overflow-hidden rounded-2xl border text-left transition-colors ${
                          active
                            ? "border-emerald-500/70 ring-1 ring-emerald-500/30"
                            : "border-white/[0.09] hover:border-white/[0.25]"
                        }`}
                      >
                        <div className="relative h-24 w-full overflow-hidden bg-zinc-900">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={tpl.image}
                            alt={tpl.title}
                            className="h-full w-full object-cover opacity-80"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/40 to-transparent" />
                          {active && (
                            <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-zinc-950">
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Active
                            </span>
                          )}
                          <span className="absolute left-3 bottom-2 font-mono text-[10px] font-medium text-zinc-200">
                            {tpl.daysLabel} · {tpl.durationLabel}
                          </span>
                        </div>
                        <div className="bg-surface p-3 space-y-0.5">
                          <p className="text-sm font-semibold text-zinc-100">{tpl.title}</p>
                          <p className="text-[11px] text-emerald-300/90">
                            {PLAN_BEST_FOR[tpl.id]}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Mon - Sun Strip */}
            {hasAnyPlannedWorkout && (
              <>
                <div className="grid grid-cols-7 gap-1.5">
                  {user.plan.map((d) => {
                    const isSelected = d.dayOfWeek === selectedDay.dayOfWeek;
                    const isToday = d.dayOfWeek === todayIdx;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSelectedDayIdx(d.dayOfWeek);
                          setIsEditing(false);
                        }}
                        className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 px-1 transition-colors ${
                          isSelected
                            ? "border-emerald-500/60 bg-emerald-500/15 text-zinc-50"
                            : "border-white/[0.07] bg-surface text-zinc-400 hover:border-white/[0.15]"
                        }`}
                      >
                        <span className="font-mono text-[11px] font-semibold">
                          {formatDayName(d.dayOfWeek)}
                        </span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            d.isRest || d.exercises.length === 0
                              ? "bg-zinc-700"
                              : isToday
                              ? "bg-emerald-400"
                              : "bg-sky-400/75"
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Focused Day Card */}
                <section className="surface-card overflow-hidden rounded-2xl">
                  <div className="relative h-36 w-full overflow-hidden bg-zinc-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverSrc}
                      alt={selectedDay.label}
                      className="h-full w-full object-cover opacity-75"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101114] via-[#101114]/50 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-4 flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-200">
                          {formatDayName(selectedDay.dayOfWeek)}
                          {selectedDay.dayOfWeek === todayIdx && (
                            <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-zinc-950">
                              Today
                            </span>
                          )}
                        </span>
                        <h2 className="mt-0.5 text-xl font-semibold text-zinc-50">
                          {selectedDay.label}
                        </h2>
                        <p className="text-xs text-zinc-300">
                          {selectedDay.exercises.length === 0
                            ? "Nothing scheduled — build one with AI or rest."
                            : `${selectedDay.exercises.length} exercises · ~${selectedDay.estimatedMin} min`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsEditing((e) => !e)}
                        className="rounded-lg border border-white/[0.15] bg-black/50 px-3 py-1.5 text-xs font-medium text-zinc-100 backdrop-blur"
                      >
                        {isEditing ? "Done" : "Edit day"}
                      </button>
                    </div>
                  </div>

                  <div className="p-4 space-y-4">
                    {selectedDay.exercises.length > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onStartWorkout(selectedDay)}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
                        >
                          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                          Start {selectedDay.label}
                        </button>
                        <ul className="space-y-2">
                          {selectedDay.exercises.map((pe, i) => {
                            const def = getExerciseById(pe.exerciseId, customExercises);
                            return (
                              <li
                                key={pe.id}
                                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5"
                              >
                                <button
                                  type="button"
                                  onClick={() => def && setGuideExercise(def)}
                                  className="flex min-w-0 flex-1 items-center gap-3 text-left group"
                                >
                                  {def && (
                                    <span className="relative h-12 w-14 shrink-0 overflow-hidden rounded-lg border border-white/[0.1] bg-zinc-900">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={getExerciseImage(def)}
                                        alt={def.name}
                                        loading="lazy"
                                        className="h-full w-full object-cover"
                                      />
                                      <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                                        <PlayCircle className="h-4 w-4 text-white drop-shadow" aria-hidden="true" />
                                      </span>
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {pe.supersetGroup && (
                                        <span className="rounded bg-violet-500/20 border border-violet-500/35 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-violet-200">
                                          {pe.supersetGroup}
                                          {selectedDay.exercises
                                            .filter((x) => x.supersetGroup === pe.supersetGroup)
                                            .findIndex((x) => x.id === pe.id) + 1}
                                        </span>
                                      )}
                                      <p className="text-xs font-semibold text-zinc-100 group-hover:text-emerald-300 truncate">
                                        {i + 1}. {def?.name ?? pe.exerciseId}
                                      </p>
                                    </div>
                                    <p className="text-[11px] text-zinc-400">
                                      {def?.muscle} · {pe.targetSets} sets × {pe.targetReps} reps
                                    </p>
                                    {user.exerciseNotes?.[pe.exerciseId] && (
                                      <p className="mt-0.5 text-[10.5px] text-sky-300/90 truncate">
                                        Note: {user.exerciseNotes[pe.exerciseId]}
                                      </p>
                                    )}
                                  </div>
                                </button>

                                {isEditing && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      title="Pair as superset (A / B / C)"
                                      onClick={() => {
                                        const cycle = [undefined, "A", "B", "C"];
                                        const next =
                                          cycle[(cycle.indexOf(pe.supersetGroup) + 1) % cycle.length];
                                        onUpdatePlan(
                                          user.plan.map((d) =>
                                            d.id !== selectedDay.id
                                              ? d
                                              : {
                                                  ...d,
                                                  exercises: d.exercises.map((x) =>
                                                    x.id === pe.id
                                                      ? { ...x, supersetGroup: next }
                                                      : x
                                                  ),
                                                }
                                          )
                                        );
                                      }}
                                      className={`rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold ${
                                        pe.supersetGroup
                                          ? "border-violet-500/40 bg-violet-500/15 text-violet-200"
                                          : "border-white/[0.1] bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                                      }`}
                                    >
                                      {pe.supersetGroup ? `SS ${pe.supersetGroup}` : "SS"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeExFromDay(selectedDay.id, pe.id)}
                                      aria-label={`Remove ${def?.name ?? "exercise"}`}
                                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                                    >
                                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-2">
                          {["ex-bench-barbell", "ex-lat-pulldown", "ex-back-squat"].map((id) => (
                            <div
                              key={id}
                              className="aspect-[16/10] overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-900"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`/exercises/${id}/0.jpg`}
                                alt=""
                                className="h-full w-full object-cover opacity-75"
                              />
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <button
                            type="button"
                            onClick={() => setAiModalOpen(true)}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
                          >
                            <Sparkles className="h-4 w-4" aria-hidden="true" />
                            Build with AI
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditing(true);
                              setPickerKey((k) => k + 1);
                              setPickerOpen(true);
                            }}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.05] px-4 py-3 text-sm font-medium text-zinc-100 hover:bg-white/[0.1]"
                          >
                            <Plus className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                            Pick Exercises
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartWorkout(undefined)}
                            className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-4 py-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.08]"
                          >
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            Live
                          </button>
                        </div>
                      </div>
                    )}

                    {isEditing && (
                      <div className="space-y-2.5 border-t border-white/[0.07] pt-3">
                        <div>
                          <label
                            htmlFor="day-label-edit"
                            className="mb-1 block text-[11px] text-zinc-400"
                          >
                            Day name
                          </label>
                          <input
                            id="day-label-edit"
                            type="text"
                            value={selectedDay.label}
                            onChange={(e) =>
                              onUpdatePlan(
                                user.plan.map((d) =>
                                  d.id === selectedDay.id
                                    ? { ...d, label: e.target.value }
                                    : d
                                )
                              )
                            }
                            className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPickerKey((k) => k + 1);
                            setPickerOpen(true);
                          }}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Add Exercise (with Photos &amp; Videos)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomExOpen(true)}
                          className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
                        >
                          + Create custom exercise (for a machine not listed)
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        )
      ) : subTab === "diary" ? (
        <div className="space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={diaryQuery}
              onChange={(e) => setDiaryQuery(e.target.value)}
              placeholder="Search past workouts (e.g. Bench, Legs)..."
              className="w-full rounded-xl border border-white/[0.09] bg-surface py-2.5 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          {filteredSessions.length === 0 ? (
            <div className="surface-card rounded-2xl p-8 text-center text-sm text-zinc-400">
              No workouts saved yet. Tap <strong className="text-zinc-200">Build with AI</strong> to create your first session.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSessions.map((sess) => (
                <article key={sess.id} className="surface-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-zinc-100">
                          {sess.title}
                        </h2>
                        <span className="font-mono text-[11px] text-zinc-500">
                          {formatShortDate(sess.date)}
                        </span>
                        {sess.prCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                            <Trophy className="h-2.5 w-2.5" aria-hidden="true" />
                            {sess.prCount} PR
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
                        {sess.durationMin} min ·{" "}
                        {Math.round(
                          unit === "lb" ? sess.totalVolumeKg * 2.20462 : sess.totalVolumeKg
                        ).toLocaleString()}{" "}
                        {unit} total lifted
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingSession(JSON.parse(JSON.stringify(sess)) as WorkoutSessionLog)
                        }
                        aria-label={`Edit ${sess.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(sess.id)}
                        aria-label={`Delete ${sess.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {sess.exercises.map((ex) => (
                      <div
                        key={ex.id}
                        className="rounded-xl border border-white/[0.05] bg-black/30 p-3 space-y-1.5"
                      >
                        <p className="text-xs font-medium text-zinc-200">{ex.name}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {ex.sets
                            .filter((st) => st.completed)
                            .map((st) => (
                              <span
                                key={st.id}
                                className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-zinc-300 tabular-nums"
                              >
                                {formatWeightValue(st.weightKg, unit)}×{st.reps}
                              </span>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  {sess.notes && (
                    <p className="text-xs text-zinc-400 border-t border-white/[0.05] pt-2">
                      {sess.notes}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-end gap-2">
            {onOpenProgressPhotos && (
              <button
                type="button"
                onClick={onOpenProgressPhotos}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                Progress Photos &amp; AI
              </button>
            )}
            <button
              type="button"
              onClick={() => setRecapOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              Share Weekly Recap Card
            </button>
          </div>
          <MuscleHeatmap sessions={user.sessions} />
          <div className="grid gap-4 lg:grid-cols-12">
          <section className="surface-card rounded-2xl p-5 lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Strength over time</h2>
                <p className="text-xs text-zinc-500">Estimated max lift (1RM)</p>
              </div>
              <select
                aria-label="Select exercise for chart"
                value={selectedExId}
                onChange={(e) => setSelectedExId(e.target.value)}
                className="rounded-xl border border-white/[0.09] bg-black/45 px-3 py-1.5 text-xs text-zinc-200"
              >
                {allExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>
            <ProgressLineChart
              data={liftHistory}
              unit={unit}
              color="#38bdf8"
              height={200}
              emptyText="Log this lift twice to see your strength curve."
            />
          </section>

          <section className="surface-card rounded-2xl p-5 lg:col-span-5 space-y-3">
            <h2 className="text-sm font-semibold text-zinc-100">Personal records</h2>
            {prBoard.length === 0 ? (
              <p className="text-xs text-zinc-500">Finish a workout to start your record board.</p>
            ) : (
              <ul className="space-y-2">
                {prBoard.slice(0, 7).map((pr) => (
                  <li
                    key={pr.name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-100 truncate">
                        {pr.name}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {formatWeight(pr.topWeight, unit)} × {pr.reps}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                        {formatWeight(pr.best1RM, unit)}
                      </p>
                      <p className="text-[10px] text-zinc-500">est. max</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          </div>
        </div>
      )}

      {/* AI Workout Builder Modal — pre-filled from onboarding preferences */}
      <AiWorkoutModal
        key={user.profile.id}
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        defaultDayIdx={selectedDayIdx}
        initialEquipment={user.profile.onboarding?.equipment ?? "full_gym"}
        initialExperience={
          user.profile.onboarding?.experience === "experienced"
            ? "intermediate"
            : "beginner"
        }
        initialNotes={
          user.profile.onboarding?.injuries &&
          user.profile.onboarding.injuries[0] !== "None"
            ? `Be mindful of: ${user.profile.onboarding.injuries.join(", ")}`
            : ""
        }
        onSaveToDay={saveAiDay}
        onStartNow={(pd) => onStartWorkout(pd)}
        onInspectExercise={(ex) => setGuideExercise(ex)}
      />

      {/* Share / Import Modal */}
      <ModalDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        titleId="share-plan-title"
        title="Share or Import Plan"
        subtitle="Swap a 7-day gym split with friends."
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={copySplitCode}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            Copy My Plan
          </button>

          <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
            <label htmlFor="import-json" className="block text-xs text-zinc-400">
              Paste a friend&apos;s plan JSON:
            </label>
            <textarea
              id="import-json"
              rows={5}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='[{"id":"...","dayOfWeek":0,"label":"Push A",...}]'
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 p-3 font-mono text-[11px] text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={importSplit}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2 text-xs font-medium text-zinc-100 hover:bg-white/[0.1]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Load Plan
            </button>
          </div>
          {shareFeedback && (
            <p className="text-xs text-emerald-300">{shareFeedback}</p>
          )}
        </div>
      </ModalDialog>

      <ExerciseGuideModal
        exercise={guideExercise}
        onClose={() => setGuideExercise(null)}
      />

      <ExercisePickerModal
        key={pickerKey}
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={`Add to ${selectedDay?.label ?? "Workout"}`}
        customExercises={customExercises}
        addedIds={(selectedDay?.exercises ?? []).map((e) => e.exerciseId)}
        onPickExercise={(def) => {
          if (selectedDay) addExToDay(selectedDay.id, def);
        }}
        onInspectExercise={(ex) => setGuideExercise(ex)}
        onCreateCustom={() => {
          setPickerOpen(false);
          setCustomExOpen(true);
        }}
      />

      <RecapCardModal
        open={recapOpen}
        onClose={() => setRecapOpen(false)}
        user={user}
      />

      {/* Custom Exercise Creator Modal */}
      <ModalDialog
        open={customExOpen}
        onClose={() => setCustomExOpen(false)}
        titleId="custom-ex-title"
        title="New Custom Exercise"
        subtitle="Save any gym machine or movement to your list"
        maxWidthClass="max-w-sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ceName.trim()) return;
            const created: ExerciseDefinition = {
              id: `cex-${createId("ex")}`,
              name: ceName.trim(),
              muscle: ceMuscle,
              secondaryMuscles: [],
              equipment: ceEquip,
              swapGroup: `custom_${ceMuscle.toLowerCase()}`,
              defaultSets: Math.min(8, Math.max(1, Number(ceSets) || 3)),
              defaultReps: ceReps.trim() || "8-12",
              defaultRestSec: 90,
              cue: "Control every rep with full range of motion.",
            };
            onAddCustomExercise(created);
            if (selectedDay) addExToDay(selectedDay.id, created);
            setCeName("");
            setCustomExOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="ce-name" className="mb-1 block text-xs text-zinc-400">
              Exercise name
            </label>
            <input
              id="ce-name"
              required
              value={ceName}
              onChange={(e) => setCeName(e.target.value)}
              placeholder="e.g. Pendulum Squat"
              className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 text-sm text-zinc-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="ce-muscle" className="mb-1 block text-xs text-zinc-400">
                Muscle
              </label>
              <select
                id="ce-muscle"
                value={ceMuscle}
                onChange={(e) => setCeMuscle(e.target.value as MuscleGroup)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-2.5 py-2 text-xs text-zinc-100"
              >
                {(["Chest","Back","Shoulders","Quads","Hamstrings","Glutes","Biceps","Triceps","Core","Full Body"] as MuscleGroup[]).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ce-equip" className="mb-1 block text-xs text-zinc-400">
                Equipment
              </label>
              <select
                id="ce-equip"
                value={ceEquip}
                onChange={(e) => setCeEquip(e.target.value as EquipmentType)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-2.5 py-2 text-xs text-zinc-100"
              >
                {(["Machine","Cable","Dumbbell","Barbell","Smith Machine","Bodyweight"] as EquipmentType[]).map((eq) => (
                  <option key={eq} value={eq}>{eq}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="ce-sets" className="mb-1 block text-xs text-zinc-400">
                Default sets
              </label>
              <input
                id="ce-sets"
                type="text"
                inputMode="numeric"
                value={ceSets}
                onChange={(e) => setCeSets(e.target.value.replace(/[^\d]/g, "").slice(0, 1))}
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 font-mono text-xs text-zinc-100"
              />
            </div>
            <div>
              <label htmlFor="ce-reps" className="mb-1 block text-xs text-zinc-400">
                Target reps
              </label>
              <input
                id="ce-reps"
                value={ceReps}
                onChange={(e) => setCeReps(e.target.value)}
                placeholder="8-12"
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 font-mono text-xs text-zinc-100"
              />
            </div>
          </div>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Save Exercise
          </button>
        </form>
      </ModalDialog>

      {/* Edit Past Workout Diary Modal */}
      <ModalDialog
        open={Boolean(editingSession)}
        onClose={() => setEditingSession(null)}
        titleId="edit-session-title"
        title="Edit Logged Workout"
        subtitle={editingSession ? formatShortDate(editingSession.date) : undefined}
        maxWidthClass="max-w-lg"
        fullMobile
      >
        {editingSession && (
          <div className="space-y-4">
            <input
              type="text"
              aria-label="Session title"
              value={editingSession.title}
              onChange={(e) =>
                setEditingSession({ ...editingSession, title: e.target.value })
              }
              className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 text-sm font-semibold text-zinc-100"
            />
            <div className="space-y-3">
              {editingSession.exercises.map((ex, exIdx) => (
                <div key={ex.id} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 space-y-2">
                  <p className="text-xs font-semibold text-zinc-100">{ex.name}</p>
                  {ex.sets.map((st, sIdx) => (
                    <div key={st.id} className="grid grid-cols-[2rem_1fr_1fr] items-center gap-2">
                      <span className="font-mono text-xs text-zinc-500">#{st.setNumber}</span>
                      <input
                        type="number"
                        step="0.5"
                        aria-label={`Set ${st.setNumber} weight`}
                        value={formatWeightValue(st.weightKg, unit)}
                        onChange={(e) => {
                          const next = { ...editingSession };
                          next.exercises[exIdx].sets[sIdx].weightKg = toKg(
                            parseFloat(e.target.value) || 0,
                            unit
                          );
                          setEditingSession({ ...next });
                        }}
                        className="rounded-lg border border-white/[0.1] bg-black/45 px-2.5 py-1.5 font-mono text-xs text-zinc-100"
                      />
                      <input
                        type="number"
                        aria-label={`Set ${st.setNumber} reps`}
                        value={st.reps}
                        onChange={(e) => {
                          const next = { ...editingSession };
                          next.exercises[exIdx].sets[sIdx].reps = Math.max(
                            0,
                            parseInt(e.target.value, 10) || 0
                          );
                          setEditingSession({ ...next });
                        }}
                        className="rounded-lg border border-white/[0.1] bg-black/45 px-2.5 py-1.5 font-mono text-xs text-zinc-100"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <textarea
              rows={2}
              value={editingSession.notes ?? ""}
              onChange={(e) =>
                setEditingSession({ ...editingSession, notes: e.target.value })
              }
              placeholder="Notes..."
              className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 text-xs text-zinc-200"
            />
            <button
              type="button"
              onClick={() => {
                const vol = Math.round(
                  editingSession.exercises.reduce(
                    (sum, ex) =>
                      sum +
                      ex.sets
                        .filter((s) => s.completed && s.type !== "warmup")
                        .reduce((t, s) => t + s.weightKg * s.reps, 0),
                    0
                  )
                );
                onUpdateSession({ ...editingSession, totalVolumeKg: vol });
                setEditingSession(null);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Save Workout Changes
            </button>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}

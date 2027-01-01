"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Droplets,
  Dumbbell,
  Flame,
  Moon,
  Play,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import {
  addDays,
  computeTrendWeight,
  estimate1RM,
  formatWeight,
  getDayIndexMondayFirst,
  getTargetsForDate,
  goalLabel,
  toIsoDate,
} from "@/lib/nutrition";
import { DailyCheckIn, UserData, WorkoutPlanDay } from "@/lib/types";
import { BrandMark } from "./ui";

interface MorningBriefOverlayProps {
  user: UserData;
  onDismiss: () => void;
  onSaveCheckIn: (checkIn: DailyCheckIn) => void;
  onLogFood: () => void;
  onStartWorkout: (planDay?: WorkoutPlanDay) => void;
}

export function MorningBriefOverlay({
  user,
  onDismiss,
  onSaveCheckIn,
  onLogFood,
  onStartWorkout,
}: MorningBriefOverlayProps) {
  const today = toIsoDate();
  const existingCheckIn = user.checkInsByDate?.[today];
  const [sleepDraft, setSleepDraft] = useState(
    existingCheckIn?.sleepHours !== undefined ? String(existingCheckIn.sleepHours) : ""
  );
  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5 | undefined>(
    existingCheckIn?.energy
  );

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const fullDate = now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const { targets, isTrainingDay, plannedDay } = getTargetsForDate(
    user.profile,
    user.plan,
    today
  );
  const trendWeight = computeTrendWeight(user.weights);
  const monday = addDays(today, -getDayIndexMondayFirst(today));
  const weekWorkouts = user.sessions.filter((s) => s.date >= monday).length;
  const waterGoalL = ((user.profile.dailyWaterGoalMl || 2500) / 1000).toFixed(1);

  // Best recent lift for a personal 1-line focus note
  let topLift: { name: string; weightKg: number; reps: number; est: number } | null = null;
  for (const s of user.sessions.slice(0, 6)) {
    for (const ex of s.exercises) {
      for (const st of ex.sets) {
        if (!st.completed || st.type === "warmup" || st.weightKg <= 0) continue;
        const est = estimate1RM(st.weightKg, st.reps);
        if (!topLift || est > topLift.est) {
          topLift = { name: ex.name, weightKg: st.weightKg, reps: st.reps, est };
        }
      }
    }
  }

  const blocker =
    user.profile.onboarding?.biggestBlockers?.[0] ||
    user.profile.onboarding?.biggestBlocker;

  const focusNote =
    isTrainingDay && plannedDay && plannedDay.exercises.length > 0
      ? `${plannedDay.label} is lined up today — grab steady carbs before you lift and aim to hit ${targets.protein}g protein.`
      : topLift
      ? `${topLift.name} (${formatWeight(topLift.weightKg, user.profile.unit)} × ${topLift.reps}) is leading your progress. Stay consistent with protein and water today.`
      : blocker
      ? `Today's focus: stay ahead of "${blocker.toLowerCase()}" — simple repeatable meals and hitting ${waterGoalL}L water keep everything moving.`
      : `Clean slate for ${fullDate.split(",")[0]} — log your first meal early and keep hydration on track.`;

  function persistCheckIn(nextEnergy?: 1 | 2 | 3 | 4 | 5) {
    const parsedSleep = parseFloat(sleepDraft);
    onSaveCheckIn({
      date: today,
      ...existingCheckIn,
      sleepHours: Number.isFinite(parsedSleep) ? Math.min(20, parsedSleep) : undefined,
      energy: nextEnergy ?? energy,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Daily Welcome Brief"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#09090b]"
      style={{
        paddingTop: "max(1.25rem, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(1.5rem, env(safe-area-inset-bottom, 0px))",
        paddingLeft: "max(1.25rem, env(safe-area-inset-left, 0px))",
        paddingRight: "max(1.25rem, env(safe-area-inset-right, 0px))",
      }}
    >
      {/* Atmospheric Gym Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-gym.jpg"
          alt=""
          className="h-72 w-full object-cover opacity-[0.22]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#09090b]/40 via-[#09090b]/92 to-[#09090b]" />
        <div
          className="absolute -top-24 left-1/2 h-80 w-[34rem] -translate-x-1/2 rounded-full blur-3xl opacity-25"
          style={{
            background: "radial-gradient(circle, #10b981 0%, transparent 70%)",
          }}
        />
      </div>

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-6 py-4 fade-up">
        {/* Brand + Date + Greeting */}
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BrandMark size={24} />
              <span className="text-sm font-semibold tracking-tight text-zinc-200 lowercase">
                {BRAND.name}
              </span>
            </div>
            <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
              {goalLabel(user.profile.goal)}
            </span>
          </div>

          <div className="space-y-1.5 pt-2">
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-emerald-400">
              {fullDate}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-50 leading-tight sm:text-[34px]">
              {greeting}, {user.profile.name}.
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400 pt-1">
              {focusNote}
            </p>
          </div>

          {/* 4-Tile Day Snapshot */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="surface-card rounded-2xl p-3.5 space-y-1">
              <p className="flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-zinc-500">
                <Dumbbell className="h-3 w-3 text-sky-400" aria-hidden="true" />
                Today
              </p>
              <p className="text-sm font-semibold text-zinc-50 truncate">
                {isTrainingDay && plannedDay ? plannedDay.label : "Rest Day"}
              </p>
              <p className="text-[11px] text-zinc-400">
                {isTrainingDay && plannedDay
                  ? `${plannedDay.exercises.length} exercises`
                  : "Steps & recovery"}
              </p>
            </div>

            <div className="surface-card rounded-2xl p-3.5 space-y-1">
              <p className="flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-zinc-500">
                <Flame className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                Target
              </p>
              <p className="font-mono text-sm font-semibold text-zinc-50 tabular-nums">
                {targets.kcal} kcal
              </p>
              <p className="font-mono text-[11px] text-emerald-300 tabular-nums">
                {targets.protein}g protein
              </p>
            </div>

            <div className="surface-card rounded-2xl p-3.5 space-y-1">
              <p className="flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-zinc-500">
                {user.profile.goal === "cut" ? (
                  <TrendingDown className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                ) : (
                  <TrendingUp className="h-3 w-3 text-sky-400" aria-hidden="true" />
                )}
                Trend
              </p>
              <p className="font-mono text-sm font-semibold text-zinc-50 tabular-nums">
                {trendWeight !== null
                  ? formatWeight(trendWeight, user.profile.unit)
                  : formatWeight(user.profile.currentWeightKg, user.profile.unit)}
              </p>
              <p className="text-[11px] text-zinc-400">
                Goal {formatWeight(user.profile.targetWeightKg, user.profile.unit)}
              </p>
            </div>

            <div className="surface-card rounded-2xl p-3.5 space-y-1">
              <p className="flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-zinc-500">
                <Droplets className="h-3 w-3 text-sky-400" aria-hidden="true" />
                Week &amp; H₂O
              </p>
              <p className="font-mono text-sm font-semibold text-zinc-50 tabular-nums">
                {weekWorkouts} workout{weekWorkouts === 1 ? "" : "s"}
              </p>
              <p className="font-mono text-[11px] text-sky-300 tabular-nums">
                {waterGoalL}L water goal
              </p>
            </div>
          </div>

          {/* Optional Quick Sleep & Energy Check-in */}
          <div className="surface-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Quick check-in (optional)
              </p>
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Moon className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                <input
                  type="text"
                  inputMode="decimal"
                  value={sleepDraft}
                  onChange={(e) =>
                    setSleepDraft(e.target.value.replace(/[^\d.]/g, "").slice(0, 4))
                  }
                  onBlur={() => persistCheckIn()}
                  placeholder="7.5"
                  aria-label="Hours slept last night"
                  className="w-12 rounded-lg border border-white/[0.1] bg-black/45 px-2 py-1 text-center font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
                <span>hrs</span>
              </label>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-400">How&apos;s your energy?</span>
              <div className="flex gap-1.5">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setEnergy(lvl);
                      persistCheckIn(lvl);
                    }}
                    className={`h-8 w-8 rounded-lg border font-mono text-xs font-semibold transition-colors ${
                      energy === lvl
                        ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                        : "border-white/[0.1] bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              if (sleepDraft || energy) persistCheckIn();
              onDismiss();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-zinc-950 shadow-[0_0_32px_rgba(16,185,129,0.28)] transition-colors hover:bg-emerald-400"
          >
            Open My Day
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (sleepDraft || energy) persistCheckIn();
                onDismiss();
                onLogFood();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.09]"
            >
              <UtensilsCrossed className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Log food
            </button>
            <button
              type="button"
              onClick={() => {
                if (sleepDraft || energy) persistCheckIn();
                onDismiss();
                onStartWorkout(plannedDay && !plannedDay.isRest ? plannedDay : undefined);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.09]"
            >
              <Play className="h-3.5 w-3.5 text-sky-400 fill-current" aria-hidden="true" />
              {plannedDay && !plannedDay.isRest ? plannedDay.label : "Workout"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

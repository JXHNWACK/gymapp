"use client";

import React, { useState } from "react";
import {
  Camera,
  Droplets,
  Footprints,
  Mic,
  Moon,
  Play,
  Plus,
  Ruler,
  Search,
  Sparkles,
  Sun,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  addDays,
  computeTrendWeight,
  formatDayName,
  formatShortDate,
  formatWeight,
  getDayIndexMondayFirst,
  getTargetsForDate,
  goalLabel,
  scaleMacros,
  sumMacros,
  toIsoDate,
} from "@/lib/nutrition";
import { createId } from "@/lib/storage";
import {
  ActiveTab,
  DailyCheckIn,
  FoodItem,
  MealLogEntry,
  MealSlot,
  UserData,
  WorkoutPlanDay,
} from "@/lib/types";
import { UK_REFERENCE_FOODS } from "@/lib/uk-foods";
import { BrandAvatar } from "./BrandAvatar";
import { MacroRing, ProgressLineChart, WeeklyBars } from "./Charts";

interface TodayViewProps {
  user: UserData;
  onOpenSpotlight: (mode: "search" | "barcode" | "photo" | "voice" | "custom", slot?: MealSlot) => void;
  onQuickLogFood: (entry: MealLogEntry) => void;
  onStartWorkout: (planDay?: WorkoutPlanDay) => void;
  onAddWater: (ml: number) => void;
  onLogBodyWeight: (weightKg: number) => void;
  onSaveCheckIn: (checkIn: DailyCheckIn) => void;
  onOpenBodyProgress: () => void;
  onOpenMorningBrief?: () => void;
  onNavigate: (tab: ActiveTab) => void;
  onQuickAskCoach: (prompt: string) => void;
  onOpenCheckIn: () => void;
}

export function TodayView({
  user,
  onOpenSpotlight,
  onQuickLogFood,
  onStartWorkout,
  onAddWater,
  onLogBodyWeight,
  onSaveCheckIn,
  onOpenBodyProgress,
  onOpenMorningBrief,
  onNavigate,
  onQuickAskCoach,
  onOpenCheckIn,
}: TodayViewProps) {
  const today = toIsoDate();
  const [weightInput, setWeightInput] = useState("");
  const todayCheckIn = user.checkInsByDate?.[today];
  const [stepsDraft, setStepsDraft] = useState(
    todayCheckIn?.steps !== undefined ? String(todayCheckIn.steps) : ""
  );
  const [sleepDraft, setSleepDraft] = useState(
    todayCheckIn?.sleepHours !== undefined ? String(todayCheckIn.sleepHours) : ""
  );
  const todayMeals = user.meals.filter((m) => m.date === today);
  const consumed = sumMacros(todayMeals);
  const { targets, isTrainingDay, plannedDay } = getTargetsForDate(
    user.profile,
    user.plan,
    today
  );

  const remainingKcal = targets.kcal - consumed.kcal;
  const remainingProtein = Math.max(0, Math.round(targets.protein - consumed.protein));
  const waterMl = user.waterByDate[today] ?? 0;
  const trendWeight = computeTrendWeight(user.weights);
  const todaySession = user.sessions.find((s) => s.date === today);

  const todayIdx = getDayIndexMondayFirst(today);
  const monday = addDays(today, -todayIdx);
  const weekBars = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    const total = sumMacros(user.meals.filter((m) => m.date === d)).kcal;
    return {
      label: formatDayName(i).slice(0, 1),
      value: Math.round(total),
      highlight: d === today,
    };
  });

  const weightData = [...user.weights]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-12)
    .map((w) => ({
      label: w.date.slice(5),
      value: user.profile.unit === "lb" ? w.weightKg * 2.20462 : w.weightKg,
    }));

  const allFoods = [...user.customFoods, ...UK_REFERENCE_FOODS];
  const quickFoods: FoodItem[] = user.favoriteFoodIds
    .slice(0, 5)
    .map((id) => allFoods.find((f) => f.id === id))
    .filter((f): f is FoodItem => Boolean(f));

  const coachTip =
    remainingProtein > 35 && remainingKcal > 300
      ? `You have ${Math.round(remainingKcal)} kcal and ${remainingProtein}g protein left. Try an M&S Chicken Arrabbiata or Nando's Butterfly.`
      : isTrainingDay && !todaySession
      ? `${plannedDay?.label ?? "Gym"} is up today. Grab some carbs beforehand and crush your top sets.`
      : "Looking solid today. Tap below for meal swaps or a quick lift check-in.";

  const macroRows = [
    { label: "Protein", val: consumed.protein, target: targets.protein, bar: "bg-emerald-400", text: "text-emerald-400" },
    { label: "Carbs", val: consumed.carbs, target: targets.carbs, bar: "bg-sky-400", text: "text-sky-400" },
    { label: "Fat", val: consumed.fat, target: targets.fat, bar: "bg-amber-400", text: "text-amber-400" },
  ];

  function quickAdd(food: FoodItem) {
    const slot: MealSlot =
      new Date().getHours() < 11 ? "breakfast" : new Date().getHours() < 16 ? "lunch" : "dinner";
    onQuickLogFood({
      id: createId("meal"),
      date: today,
      slot,
      name: food.name,
      brand: food.brand,
      source: food.source,
      servings: 1,
      servingLabel: food.servingLabel,
      macros: scaleMacros(food.macros, 1),
      imageUrl: food.imageUrl,
      loggedAt: new Date().toISOString(),
      foodId: food.id,
    });
  }

  return (
    <div className="space-y-5 fade-up">
      {/* Simple Friendly Header */}
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs text-zinc-500">{formatShortDate(today)}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-[26px]">
            Hey, {user.profile.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenMorningBrief && (
            <button
              type="button"
              onClick={onOpenMorningBrief}
              aria-label="Open daily welcome brief"
              className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-white/[0.09]"
            >
              <Sun className="h-3 w-3 text-amber-300" aria-hidden="true" />
              Brief
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCheckIn}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Weekly Check-In
          </button>
          <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-xs font-medium text-zinc-300">
            {goalLabel(user.profile.goal)}
          </span>
        </div>
      </header>

      {/* Primary Action: Add Food */}
      <div className="surface-card flex items-center gap-2 rounded-2xl p-2 pl-3.5 transition-colors hover:border-white/[0.15]">
        <Search className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
        <button
          type="button"
          onClick={() => onOpenSpotlight("search")}
          className="min-w-0 flex-1 py-2 text-left text-sm text-zinc-300 truncate"
        >
          What did you eat or drink?
        </button>
        <button
          type="button"
          onClick={() => onOpenSpotlight("voice")}
          aria-label="Voice log food"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.09] bg-white/[0.05] text-zinc-100 hover:bg-white/[0.1]"
        >
          <Mic className="h-4 w-4 text-sky-400" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onOpenSpotlight("photo")}
          aria-label="Take photo of food"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.05] px-3 text-xs font-medium text-zinc-100 hover:bg-white/[0.1]"
        >
          <Camera className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <span className="hidden sm:inline">Photo</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenSpotlight("search")}
          className="inline-flex h-10 items-center gap-1 rounded-xl bg-emerald-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add
        </button>
      </div>

      {/* Main 2-Card Hero: Calories + Today's Workout Photo */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Step 1: Calories & Macros */}
        <section className="surface-card rounded-2xl p-5 lg:col-span-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">Calories today</h2>
            <button
              type="button"
              onClick={() => onNavigate("nutrition")}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              See all meals →
            </button>
          </div>

          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <MacroRing
              value={consumed.kcal}
              target={targets.kcal}
              size={146}
              label={`${Math.abs(Math.round(remainingKcal))}`}
              sublabel={remainingKcal >= 0 ? "kcal left" : "kcal over"}
            />
            <div className="w-full flex-1 space-y-3">
              {macroRows.map((row) => {
                const pct = row.target > 0 ? Math.min(100, Math.round((row.val / row.target) * 100)) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-medium text-zinc-200">{row.label}</span>
                      <span className="font-mono tabular-nums text-zinc-400">
                        <strong className={row.text}>{Math.round(row.val)}g</strong> / {row.target}g
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${row.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center justify-between pt-2 text-xs">
                <span className="flex items-center gap-1.5 text-zinc-400">
                  <Droplets className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  {(waterMl / 1000).toFixed(1)}L water
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={waterMl <= 0}
                    onClick={() => onAddWater(-250)}
                    aria-label="Remove 250ml water"
                    className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-1 font-mono text-[11px] text-zinc-300 hover:bg-white/[0.1] disabled:opacity-35"
                  >
                    −250
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddWater(250)}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-1 font-mono text-[11px] text-zinc-200 hover:bg-white/[0.1]"
                  >
                    +250ml
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddWater(500)}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-1 font-mono text-[11px] text-zinc-200 hover:bg-white/[0.1]"
                  >
                    +500ml
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Step 2: Today's Workout Hero Card with Real Photography */}
        <section className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-surface lg:col-span-6 min-h-[240px] flex flex-col justify-end">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-gym.jpg"
            alt="Today's gym workout"
            className="absolute inset-0 h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/65 to-[#09090b]/25" />

          <div className="relative p-5 space-y-4">
            <div>
              <span className="inline-flex rounded-full border border-emerald-400/30 bg-black/50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 backdrop-blur">
                {todaySession
                  ? "Done today"
                  : isTrainingDay
                  ? "Today's Workout"
                  : "Flexible"}
              </span>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">
                {todaySession
                  ? todaySession.title
                  : plannedDay && !plannedDay.isRest && plannedDay.exercises.length > 0
                  ? plannedDay.label
                  : "No workout planned"}
              </h2>
              <p className="mt-0.5 text-sm text-zinc-300">
                {todaySession
                  ? `${todaySession.durationMin} min · ${todaySession.totalVolumeKg.toLocaleString()} kg lifted`
                  : plannedDay && !plannedDay.isRest && plannedDay.exercises.length > 0
                  ? `${plannedDay.exercises.length} exercises · ~${plannedDay.estimatedMin} min`
                  : "Let AI build a custom session or start an empty workout."}
              </p>
            </div>

            <div className="flex gap-2">
              {plannedDay && !plannedDay.isRest && plannedDay.exercises.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onStartWorkout(plannedDay)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  {todaySession ? "Log Another" : "Start Workout"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate("train")}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Build with AI
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartWorkout(undefined)}
                className="rounded-xl border border-white/[0.15] bg-black/50 px-4 py-3 text-xs font-medium text-zinc-100 backdrop-blur hover:bg-black/70"
              >
                Empty
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Quick Re-log Branded UK Items */}
      {quickFoods.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">Quick add favourites</h2>
            <button
              type="button"
              onClick={() => onNavigate("nutrition")}
              className="text-xs text-zinc-400 hover:text-zinc-200"
            >
              Edit list
            </button>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-2 px-0.5 scroll-fade-x pr-4">
            {quickFoods.map((food) => (
              <button
                key={food.id}
                type="button"
                onClick={() => quickAdd(food)}
                className="surface-card flex shrink-0 items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left transition-colors hover:border-emerald-500/40 hover:bg-elevated"
              >
                <BrandAvatar
                  brand={food.brand}
                  name={food.name}
                  imageUrl={food.imageUrl}
                  size={38}
                />
                <div>
                  <p className="text-xs font-semibold text-zinc-100 whitespace-nowrap">
                    {food.brand || food.name}
                  </p>
                  <p className="text-[11px] text-zinc-400 whitespace-nowrap">
                    {Math.round(food.macros.kcal)} kcal ·{" "}
                    <span className="text-emerald-400">{Math.round(food.macros.protein)}g P</span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Simple AI Coach Card */}
      <section className="surface-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-zinc-100">AI Advice</p>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{coachTip}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onQuickAskCoach("What should I eat for the rest of today?")}
          className="shrink-0 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2 text-xs font-medium text-zinc-100 hover:bg-white/[0.1]"
        >
          Ask Coach
        </button>
      </section>

      {/* Whoop-style Daily Check-in: Steps, Sleep & Energy */}
      <section className="surface-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
            <label className="flex items-center gap-2 text-xs text-zinc-400">
              <Footprints className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <input
                type="text"
                inputMode="numeric"
                value={stepsDraft}
                onChange={(e) => setStepsDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
                onBlur={() => {
                  const val = parseInt(stepsDraft, 10);
                  onSaveCheckIn({
                    date: today,
                    ...todayCheckIn,
                    steps: Number.isFinite(val) ? val : undefined,
                  });
                }}
                placeholder="Steps"
                aria-label="Daily steps"
                className="w-20 rounded-lg border border-white/[0.09] bg-black/40 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-zinc-400">
              <Moon className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
              <input
                type="text"
                inputMode="decimal"
                value={sleepDraft}
                onChange={(e) => setSleepDraft(e.target.value.replace(/[^\d.]/g, "").slice(0, 4))}
                onBlur={() => {
                  const val = parseFloat(sleepDraft);
                  onSaveCheckIn({
                    date: today,
                    ...todayCheckIn,
                    sleepHours: Number.isFinite(val) ? Math.min(20, val) : undefined,
                  });
                }}
                placeholder="Sleep hrs"
                aria-label="Hours slept"
                className="w-20 rounded-lg border border-white/[0.09] bg-black/40 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 mr-0.5">Energy</span>
            {([1, 2, 3, 4, 5] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() =>
                  onSaveCheckIn({
                    date: today,
                    ...todayCheckIn,
                    energy: lvl,
                  })
                }
                aria-label={`Energy ${lvl} out of 5`}
                className={`h-7 w-7 rounded-lg border font-mono text-[11px] font-semibold transition-colors ${
                  todayCheckIn?.energy === lvl
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                    : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.08]"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Weight & Weekly Overview */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="surface-card rounded-2xl p-5 lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Your weight</h2>
              <div className="mt-0.5 flex items-center gap-2">
                <span className="font-mono text-lg font-semibold text-zinc-50 tabular-nums">
                  {trendWeight !== null
                    ? formatWeight(trendWeight, user.profile.unit)
                    : "—"}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                  {user.profile.goal === "cut" ? (
                    <TrendingDown className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <TrendingUp className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  )}
                  Target {formatWeight(user.profile.targetWeightKg, user.profile.unit)}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenBodyProgress}
                className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.1]"
              >
                <Ruler className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Body &amp; Photos
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = parseFloat(weightInput);
                  if (!Number.isFinite(val) || val <= 20 || val >= 300) return;
                  const kg = user.profile.unit === "lb" ? val / 2.20462 : val;
                  onLogBodyWeight(Math.round(kg * 10) / 10);
                  setWeightInput("");
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  placeholder={`Add ${user.profile.unit}`}
                  aria-label="Log body weight"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="w-24 rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-white/[0.09] bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.1]"
                >
                  Save
                </button>
              </form>
            </div>
          </div>
          <ProgressLineChart data={weightData} unit={user.profile.unit} height={145} />
        </section>

        <section className="surface-card rounded-2xl p-5 lg:col-span-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">This week</h2>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">
              {targets.kcal} kcal goal
            </span>
          </div>
          <WeeklyBars
            days={weekBars}
            maxVal={Math.max(targets.kcal * 1.15, ...weekBars.map((b) => b.value))}
          />
          <p className="text-xs text-zinc-500">Aim for consistency across the week.</p>
        </section>
      </div>
    </div>
  );
}

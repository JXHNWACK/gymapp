import {
  ActivityLevel,
  BodyWeightEntry,
  GoalType,
  MacroValues,
  MealLogEntry,
  UserProfile,
  WeightUnit,
  WorkoutPlanDay,
} from "./types";

const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GOAL_DELTA_KCAL: Record<GoalType, number> = {
  cut: -450,
  maintain: 0,
  lean_bulk: 250,
};

export function toIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDayIndexMondayFirst(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const jsDay = dt.getDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function formatDayName(dayIdx: number): string {
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][dayIdx] ?? "Mon";
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return toIsoDate(dt);
}

export function roundMacro(val: number): number {
  return Math.max(0, Math.round(val));
}

export function calculateBaseTargets(profile: UserProfile): MacroValues {
  if (profile.manualTargets) {
    return profile.manualTargets;
  }

  // Mifflin-St Jeor equation
  const sexOffset =
    profile.sex === "male" ? 5 : profile.sex === "female" ? -161 : -78;
  const bmr =
    10 * profile.currentWeightKg + 6.25 * profile.heightCm - 5 * profile.age + sexOffset;
  const tdee = bmr * ACTIVITY_MULTIPLIER[profile.activity];
  const kcal = Math.max(1300, Math.round((tdee + GOAL_DELTA_KCAL[profile.goal]) / 10) * 10);

  // Protein anchored to body weight (higher on cuts to retain muscle)
  const proteinPerKg = profile.goal === "cut" ? 2.1 : profile.goal === "lean_bulk" ? 1.85 : 1.9;
  const protein = Math.round(profile.currentWeightKg * proteinPerKg);

  // Fat ~26% of kcal, min 45g
  const fat = Math.max(45, Math.round((kcal * 0.26) / 9));

  // Remainder to carbs
  const carbs = Math.max(60, Math.round((kcal - protein * 4 - fat * 9) / 4));

  return { kcal, protein, carbs, fat };
}

export function getTargetsForDate(
  profile: UserProfile,
  plan: WorkoutPlanDay[],
  dateStr: string
): { targets: MacroValues; isTrainingDay: boolean; plannedDay?: WorkoutPlanDay } {
  const base = calculateBaseTargets(profile);
  const dayIdx = getDayIndexMondayFirst(dateStr);
  const plannedDay = plan.find((d) => d.dayOfWeek === dayIdx);
  const isTrainingDay = Boolean(plannedDay && !plannedDay.isRest);

  if (!isTrainingDay || !profile.trainingDayCarbShiftG) {
    return { targets: base, isTrainingDay, plannedDay };
  }

  const extraCarbs = Math.round(profile.trainingDayCarbShiftG);
  return {
    targets: {
      kcal: base.kcal + extraCarbs * 4,
      protein: base.protein,
      carbs: base.carbs + extraCarbs,
      fat: base.fat,
    },
    isTrainingDay,
    plannedDay,
  };
}

export function sumMacros(meals: MealLogEntry[]): MacroValues {
  return meals.reduce<MacroValues>(
    (acc, meal) => ({
      kcal: acc.kcal + meal.macros.kcal,
      protein: acc.protein + meal.macros.protein,
      carbs: acc.carbs + meal.macros.carbs,
      fat: acc.fat + meal.macros.fat,
      fiber: Math.round(((acc.fiber ?? 0) + (meal.macros.fiber ?? 0)) * 10) / 10,
      caffeineMg: (acc.caffeineMg ?? 0) + (meal.macros.caffeineMg ?? 0),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, caffeineMg: 0 }
  );
}

export function scaleMacros(base: MacroValues, multiplier: number): MacroValues {
  return {
    kcal: Math.round(base.kcal * multiplier),
    protein: Math.round(base.protein * multiplier),
    carbs: Math.round(base.carbs * multiplier),
    fat: Math.round(base.fat * multiplier),
    fiber: base.fiber !== undefined ? Math.round(base.fiber * multiplier * 10) / 10 : undefined,
    caffeineMg:
      base.caffeineMg !== undefined ? Math.round(base.caffeineMg * multiplier) : undefined,
  };
}

export function applyPhotoAdjustments(
  base: MacroValues,
  portion: "small" | "normal" | "large",
  oil: "none" | "light" | "heavy"
): MacroValues {
  const mult = portion === "small" ? 0.75 : portion === "large" ? 1.3 : 1;
  const oilFat = oil === "none" ? 0 : oil === "light" ? 7 : 15;
  return {
    kcal: Math.round(base.kcal * mult + oilFat * 9),
    protein: Math.round(base.protein * mult),
    carbs: Math.round(base.carbs * mult),
    fat: Math.round(base.fat * mult + oilFat),
  };
}

export function formatWeight(weightKg: number, unit: WeightUnit): string {
  if (unit === "lb") {
    return `${(weightKg * 2.20462).toFixed(1)} lb`;
  }
  const rounded = Math.round(weightKg * 10) / 10;
  return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)} kg`;
}

export function formatWeightValue(weightKg: number, unit: WeightUnit): number {
  if (unit === "lb") {
    return Math.round(weightKg * 2.20462 * 2) / 2;
  }
  return Math.round(weightKg * 10) / 10;
}

export function toKg(displayWeight: number, unit: WeightUnit): number {
  if (unit === "lb") {
    return Math.round((displayWeight / 2.20462) * 10) / 10;
  }
  return Math.round(displayWeight * 10) / 10;
}

/** Epley formula for estimated 1-rep max. */
export function estimate1RM(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/** Exponential smoothing trend weight (filters out daily water noise). */
export function computeTrendWeight(entries: BodyWeightEntry[]): number | null {
  if (entries.length === 0) return null;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  let trend = sorted[0].weightKg;
  for (let i = 1; i < sorted.length; i++) {
    trend = trend * 0.78 + sorted[i].weightKg * 0.22;
  }
  return Math.round(trend * 10) / 10;
}

export function sourceLabel(source: MealLogEntry["source"]): string {
  switch (source) {
    case "open_food_facts":
      return "Verified";
    case "uk_reference":
      return "Menu Ref";
    case "label_scan":
      return "Label Scan";
    case "ai_estimate":
      return "AI Est.";
    case "custom":
      return "Custom";
  }
}

export function goalLabel(goal: GoalType): string {
  switch (goal) {
    case "cut":
      return "Fat Loss";
    case "maintain":
      return "Maintain";
    case "lean_bulk":
      return "Lean Bulk";
  }
}

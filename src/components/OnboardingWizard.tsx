"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Droplets,
  Dumbbell,
  Eye,
  EyeOff,
  Flame,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { findUkBrand } from "@/lib/brands-uk";
import { calculateBaseTargets, formatWeight, goalLabel, toKg } from "@/lib/nutrition";
import { BrandMarkBadge } from "./BrandAvatar";
import {
  ActivityLevel,
  GoalType,
  OnboardingAnswers,
  SexType,
  UserProfile,
  WeightUnit,
} from "@/lib/types";

export interface OnboardingPayload {
  name: string;
  email: string;
  password?: string;
  inviteCode?: string;
  goal: GoalType;
  sex: SexType;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activity: ActivityLevel;
  unit: WeightUnit;
  preferredChains: string[];
  dailyWaterGoalMl: number;
  onboarding: OnboardingAnswers;
}

interface OnboardingWizardProps {
  mode: "signup" | "edit";
  requirePassword?: boolean;
  initialProfile?: UserProfile;
  submitting?: boolean;
  error?: string | null;
  onCancel: () => void;
  onComplete: (payload: OnboardingPayload) => void | Promise<void>;
}

const DIET_OPTIONS = [
  "No restrictions",
  "High protein",
  "Vegetarian",
  "Vegan",
  "Halal",
  "Dairy-free",
  "Gluten-free",
  "Pescatarian",
];

const UK_CHAIN_GROUPS: Array<{ title: string; items: string[] }> = [
  {
    title: "Supermarkets & shops",
    items: [
      "Tesco",
      "Sainsbury's",
      "Asda",
      "Aldi UK",
      "Lidl GB",
      "Morrisons",
      "M&S Food",
      "Waitrose",
      "Co-op",
      "Ocado",
      "Iceland",
      "Boots UK",
      "Holland & Barrett",
    ],
  },
  {
    title: "Restaurants & fast food",
    items: [
      "Nando's UK",
      "McDonald's UK",
      "KFC UK",
      "Burger King UK",
      "Popeyes UK",
      "Wingstop UK",
      "Five Guys UK",
      "Wagamama",
      "Subway UK",
      "Domino's UK",
      "Tortilla",
      "LEON",
      "itsu",
    ],
  },
  {
    title: "Coffee & grab-and-go",
    items: [
      "Greggs",
      "Pret A Manger",
      "Costa Coffee",
      "Starbucks UK",
      "Caffè Nero",
      "Gail's",
    ],
  },
];

const INJURY_OPTIONS = [
  "None",
  "Lower back",
  "Knees",
  "Shoulders",
  "Wrists",
  "Hips",
];

const BLOCKER_OPTIONS = [
  "Staying consistent",
  "Eating out & takeaways",
  "Late-night cravings",
  "Hitting protein",
  "Busy schedule",
  "Gym confidence",
  "Weekend drinks & socials",
  "Meal prep & cooking",
  "Low energy / sleep",
];

function computeActivity(
  jobActivity: OnboardingAnswers["jobActivity"],
  daysPerWeek: number
): ActivityLevel {
  const score =
    (jobActivity === "desk" ? 0 : jobActivity === "mixed" ? 1 : 2) +
    (daysPerWeek <= 2 ? 0 : daysPerWeek <= 4 ? 1 : 2);
  if (score <= 0) return "light";
  if (score <= 2) return "moderate";
  if (score === 3) return "active";
  return "very_active";
}

export function OnboardingWizard({
  mode,
  requirePassword = false,
  initialProfile,
  submitting = false,
  error = null,
  onCancel,
  onComplete,
}: OnboardingWizardProps) {
  const isEdit = mode === "edit";
  // Steps: 0 = Basics (data/age/height/weight), 1..5 = 5 health/fitness Qs, 6 = Plan Summary
  const [step, setStep] = useState(isEdit ? 1 : 0);
  const [localError, setLocalError] = useState<string | null>(null);

  // Step 0: Account + Body basics
  const [name, setName] = useState(initialProfile?.name ?? "");
  const [email, setEmail] = useState(initialProfile?.email ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [inviteCode, setInviteCode] = useState(initialProfile?.inviteCode ?? "");
  const [unit, setUnit] = useState<WeightUnit>(initialProfile?.unit ?? "kg");
  const [ageDraft, setAgeDraft] = useState(initialProfile ? String(initialProfile.age) : "");
  const [sex, setSex] = useState<SexType>(initialProfile?.sex ?? "male");
  const [heightDraft, setHeightDraft] = useState(
    initialProfile ? String(initialProfile.heightCm) : ""
  );
  const [weightDraft, setWeightDraft] = useState(
    initialProfile
      ? String(
          initialProfile.unit === "lb"
            ? Math.round(initialProfile.currentWeightKg * 2.20462 * 10) / 10
            : initialProfile.currentWeightKg
        )
      : ""
  );
  const [targetWeightDraft, setTargetWeightDraft] = useState(
    initialProfile
      ? String(
          initialProfile.unit === "lb"
            ? Math.round(initialProfile.targetWeightKg * 2.20462 * 10) / 10
            : initialProfile.targetWeightKg
        )
      : ""
  );

  // Q1: Goal & pace
  const [goal, setGoal] = useState<GoalType>(initialProfile?.goal ?? "cut");
  const [pace, setPace] = useState<OnboardingAnswers["pace"]>(
    initialProfile?.onboarding?.pace ?? "steady"
  );

  // Q2: Training experience, days/wk & equipment
  const [experience, setExperience] = useState<OnboardingAnswers["experience"]>(
    initialProfile?.onboarding?.experience ?? "beginner"
  );
  const [daysPerWeek, setDaysPerWeek] = useState(
    initialProfile?.onboarding?.daysPerWeek ?? 3
  );
  const [equipment, setEquipment] = useState<OnboardingAnswers["equipment"]>(
    initialProfile?.onboarding?.equipment ?? "full_gym"
  );

  // Q3: Food style, avoids & UK shops
  const [dietPrefs, setDietPrefs] = useState<string[]>(
    initialProfile?.onboarding?.dietPrefs ?? ["No restrictions"]
  );
  const [foodAvoids, setFoodAvoids] = useState(
    initialProfile?.onboarding?.foodAvoids ?? ""
  );
  const [preferredChains, setPreferredChains] = useState<string[]>(
    initialProfile?.preferredChains ?? ["Nando's UK", "Tesco", "M&S Food"]
  );

  // Q4: Aches, injuries or movements to skip
  const [injuries, setInjuries] = useState<string[]>(
    initialProfile?.onboarding?.injuries ?? ["None"]
  );

  // Q5: Daily routine & biggest struggles (multi-select)
  const [jobActivity, setJobActivity] = useState<OnboardingAnswers["jobActivity"]>(
    initialProfile?.onboarding?.jobActivity ?? "desk"
  );
  const [biggestBlockers, setBiggestBlockers] = useState<string[]>(() => {
    const existing = initialProfile?.onboarding?.biggestBlockers;
    if (existing && existing.length > 0) return existing;
    if (initialProfile?.onboarding?.biggestBlocker) {
      return [initialProfile.onboarding.biggestBlocker];
    }
    return ["Staying consistent"];
  });

  const parsedAge = Math.max(14, Math.min(100, Math.round(Number(ageDraft) || 26)));
  const parsedHeight = Math.max(120, Math.min(230, Math.round(Number(heightDraft) || 176)));
  const parsedWeightKg = toKg(
    Math.max(30, Number(weightDraft) || (unit === "lb" ? 172 : 78)),
    unit
  );
  const parsedTargetWeightKg = toKg(
    Math.max(30, Number(targetWeightDraft) || Number(weightDraft) || (unit === "lb" ? 165 : 75)),
    unit
  );
  const computedActivity = computeActivity(jobActivity, daysPerWeek);
  const computedWaterMl = Math.max(
    2000,
    Math.min(4000, Math.round((parsedWeightKg * 35) / 100) * 100)
  );

  const previewProfile: UserProfile = useMemo(
    () => ({
      id: initialProfile?.id ?? "preview",
      name: name.trim() || "You",
      email: email.trim().toLowerCase() || "you@example.co.uk",
      avatarInitials: "Y",
      accentHex: "#10b981",
      goal,
      sex,
      age: parsedAge,
      heightCm: parsedHeight,
      currentWeightKg: parsedWeightKg,
      targetWeightKg: parsedTargetWeightKg,
      activity: computedActivity,
      unit,
      trainingDayCarbShiftG: 20,
      manualTargets: null,
      preferredChains,
      dailyWaterGoalMl: computedWaterMl,
    }),
    [
      initialProfile?.id,
      name,
      email,
      goal,
      sex,
      parsedAge,
      parsedHeight,
      parsedWeightKg,
      parsedTargetWeightKg,
      computedActivity,
      unit,
      preferredChains,
      computedWaterMl,
    ]
  );

  const baseTargets = calculateBaseTargets(previewProfile);
  const trainDayKcal = baseTargets.kcal + 20 * 4;

  function toggleChip(
    list: string[],
    setter: (v: string[]) => void,
    item: string,
    exclusive?: string
  ) {
    if (exclusive && item === exclusive) {
      setter([exclusive]);
      return;
    }
    const withoutExcl = exclusive ? list.filter((x) => x !== exclusive) : list;
    if (withoutExcl.includes(item)) {
      const next = withoutExcl.filter((x) => x !== item);
      setter(next.length === 0 && exclusive ? [exclusive] : next);
    } else {
      setter([...withoutExcl, item]);
    }
  }

  function handleNext() {
    setLocalError(null);
    if (step === 0 && !isEdit) {
      if (!name.trim()) {
        setLocalError("Please enter your name.");
        return;
      }
      if (!email.trim() || !email.includes("@")) {
        setLocalError("Please enter a valid email address.");
        return;
      }
      if (requirePassword && password.length < 6) {
        setLocalError("Password must be at least 6 characters.");
        return;
      }
      const a = Number(ageDraft);
      const h = Number(heightDraft);
      const w = Number(weightDraft);
      if (!Number.isFinite(a) || a < 14 || a > 100) {
        setLocalError("Please enter your age (14–100).");
        return;
      }
      if (!Number.isFinite(h) || h < 120 || h > 230) {
        setLocalError("Please enter your height in cm (120–230).");
        return;
      }
      if (!Number.isFinite(w) || w < (unit === "lb" ? 66 : 30) || w > (unit === "lb" ? 600 : 270)) {
        setLocalError(`Please enter your current weight in ${unit}.`);
        return;
      }
    }
    setStep((s) => Math.min(6, s + 1));
  }

  function handleSubmit() {
    setLocalError(null);
    const payload: OnboardingPayload = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: password || undefined,
      inviteCode: inviteCode.trim() || undefined,
      goal,
      sex,
      age: parsedAge,
      heightCm: parsedHeight,
      currentWeightKg: parsedWeightKg,
      targetWeightKg: parsedTargetWeightKg,
      activity: computedActivity,
      unit,
      preferredChains,
      dailyWaterGoalMl: computedWaterMl,
      onboarding: {
        pace,
        experience,
        daysPerWeek,
        equipment,
        dietPrefs: dietPrefs.length > 0 ? dietPrefs : ["No restrictions"],
        foodAvoids: foodAvoids.trim() || undefined,
        injuries: injuries.length > 0 ? injuries : ["None"],
        jobActivity,
        biggestBlocker: biggestBlockers[0] ?? "Staying consistent",
        biggestBlockers:
          biggestBlockers.length > 0 ? biggestBlockers : ["Staying consistent"],
        completedAt: new Date().toISOString(),
      },
    };
    void onComplete(payload);
  }

  const totalQs = 5;
  const pct = step === 0 ? 10 : step >= 6 ? 100 : Math.round(((step + 0.2) / (totalQs + 1)) * 100);
  const shownError = localError || error;

  return (
    <div className="space-y-4 fade-up">
      {/* Progress bar & header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono uppercase tracking-[0.08em] text-emerald-400">
            {step === 0
              ? "Your details"
              : step <= 5
              ? `Question ${step} of 5`
              : "Your Plan"}
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="text-zinc-400 hover:text-zinc-200"
          >
            {isEdit ? "Close" : "Back to Sign In"}
          </button>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Step 0: Account + Body Basics */}
      {step === 0 && (
        <div className="space-y-3.5">
          <div>
            <h2 className="text-lg font-semibold text-zinc-50">Tell us about you</h2>
            <p className="text-xs text-zinc-400">
              Used to work out your daily calories, protein &amp; gym plan.
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="ob-name" className="mb-1 block text-[11px] text-zinc-400">
                First name
              </label>
              <input
                id="ob-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex"
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ob-email" className="mb-1 block text-[11px] text-zinc-400">
                Email
              </label>
              <input
                id="ob-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.co.uk"
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
          </div>

          {requirePassword && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="ob-pass" className="mb-1 block text-[11px] text-zinc-400">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="ob-pass"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2.5 pr-10 text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="ob-invite" className="mb-1 block text-[11px] text-zinc-400">
                  Invite code (optional)
                </label>
                <input
                  id="ob-invite"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="CADENCE-UK-2026"
                  className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2.5 font-mono text-xs uppercase text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Unit + Sex + Age */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <p className="mb-1 text-[11px] text-zinc-400">Unit</p>
              <div className="grid grid-cols-2 rounded-xl border border-white/[0.1] bg-black/45 p-0.5">
                {(["kg", "lb"] as WeightUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`rounded-lg py-1.5 text-xs font-medium ${
                      unit === u ? "bg-white/[0.14] text-zinc-50" : "text-zinc-400"
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="ob-sex" className="mb-1 block text-[11px] text-zinc-400">
                Sex
              </label>
              <select
                id="ob-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value as SexType)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-2 py-2 text-xs text-zinc-100 focus:outline-none"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="ob-age" className="mb-1 block text-[11px] text-zinc-400">
                Age
              </label>
              <input
                id="ob-age"
                type="text"
                inputMode="numeric"
                value={ageDraft}
                onChange={(e) => setAgeDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
                placeholder="26"
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
          </div>

          {/* Height + Current Weight + Goal Weight */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="ob-height" className="mb-1 block text-[11px] text-zinc-400">
                Height (cm)
              </label>
              <input
                id="ob-height"
                type="text"
                inputMode="numeric"
                value={heightDraft}
                onChange={(e) => setHeightDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
                placeholder="178"
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ob-weight" className="mb-1 block text-[11px] text-zinc-400">
                Weight ({unit})
              </label>
              <input
                id="ob-weight"
                type="text"
                inputMode="decimal"
                value={weightDraft}
                onChange={(e) => setWeightDraft(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))}
                placeholder={unit === "lb" ? "175" : "79"}
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ob-target" className="mb-1 block text-[11px] text-zinc-400">
                Goal ({unit})
              </label>
              <input
                id="ob-target"
                type="text"
                inputMode="decimal"
                value={targetWeightDraft}
                onChange={(e) =>
                  setTargetWeightDraft(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))
                }
                placeholder={unit === "lb" ? "165" : "75"}
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Q1: Goal & Pace */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-50">
              What are you trying to achieve?
            </h2>
            <p className="text-xs text-zinc-400">
              Sets your calories, protein target &amp; Weekly Check-In.
            </p>
          </div>
          <div className="space-y-2">
            {(
              [
                { id: "cut", title: "Lose fat", desc: "Drop body fat while keeping muscle & strength" },
                { id: "maintain", title: "Maintain & recomposition", desc: "Build muscle slowly and feel leaner at steady weight" },
                { id: "lean_bulk", title: "Build muscle", desc: "Small surplus for clean strength & size gains" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGoal(opt.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                  goal === opt.id
                    ? "border-emerald-500/60 bg-emerald-500/12"
                    : "border-white/[0.08] bg-white/[0.025] hover:border-white/[0.18]"
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-zinc-100">{opt.title}</p>
                  <p className="text-xs text-zinc-400">{opt.desc}</p>
                </div>
                {goal === opt.id && (
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <p className="text-xs text-zinc-400">Preferred pace</p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "gentle", label: "Gentle" },
                  { id: "steady", label: "Steady" },
                  { id: "focused", label: "Focused" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPace(p.id)}
                  className={`rounded-xl border py-2 text-xs font-medium ${
                    pace === p.id
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-white/[0.08] bg-white/[0.025] text-zinc-400"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Q2: Training Background & Setup */}
      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-50">
              How do you train?
            </h2>
            <p className="text-xs text-zinc-400">
              Powers your AI Workout Builder &amp; weekly calorie cycling.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs text-zinc-400">Experience</p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "beginner", label: "Beginner" },
                  { id: "returning", label: "Returning" },
                  { id: "experienced", label: "Experienced" },
                ] as const
              ).map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setExperience(ex.id)}
                  className={`rounded-xl border py-2.5 text-xs font-medium ${
                    experience === ex.id
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-white/[0.08] bg-white/[0.025] text-zinc-300"
                  }`}
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-zinc-400">Gym days per week</p>
            <div className="grid grid-cols-5 gap-1.5">
              {[2, 3, 4, 5, 6].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDaysPerWeek(d)}
                  className={`rounded-xl border py-2.5 font-mono text-sm font-semibold ${
                    daysPerWeek === d
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-white/[0.08] bg-white/[0.025] text-zinc-300"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-zinc-400">Equipment you have</p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "full_gym", label: "Full Gym" },
                  { id: "machines", label: "Machines & Cables" },
                  { id: "dumbbells", label: "Dumbbells" },
                  { id: "bodyweight", label: "Home / Bodyweight" },
                ] as const
              ).map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => setEquipment(eq.id)}
                  className={`rounded-xl border py-2.5 px-2 text-xs font-medium ${
                    equipment === eq.id
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-white/[0.08] bg-white/[0.025] text-zinc-300"
                  }`}
                >
                  {eq.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Q3: Food Style, Dislikes & UK Shops */}
      {step === 3 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-50">
              How do you like to eat?
            </h2>
            <p className="text-xs text-zinc-400">
              Personalises AI Coach meals &amp; UK eat-out picks.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-zinc-300 font-medium">Dietary style</p>
              <span className="text-[10.5px] text-zinc-500">Pick as many as apply</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DIET_OPTIONS.map((opt) => {
                const selected = dietPrefs.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => toggleChip(dietPrefs, setDietPrefs, opt, "No restrictions")}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-emerald-500/55 bg-emerald-500/18 text-emerald-200"
                        : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/[0.16]"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />}
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="ob-avoids" className="mb-1 block text-xs text-zinc-400">
              Any allergies or foods you hate? (optional)
            </label>
            <input
              id="ob-avoids"
              type="text"
              value={foodAvoids}
              onChange={(e) => setFoodAvoids(e.target.value)}
              placeholder="e.g. peanuts, mushrooms, tuna"
              className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-zinc-300 font-medium">Go-to UK shops &amp; restaurants</p>
              <span className="font-mono text-[10.5px] text-sky-300">
                {preferredChains.length} selected
              </span>
            </div>
            <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
              {UK_CHAIN_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-zinc-500">
                    {group.title}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map((c) => {
                      const selected = preferredChains.includes(c);
                      const brand = findUkBrand(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleChip(preferredChains, setPreferredChains, c)}
                          className={`inline-flex items-center gap-1.5 rounded-full border py-1 ${
                            brand ? "pl-1 pr-2.5" : "px-2.5"
                          } text-[11px] font-medium transition-colors ${
                            selected
                              ? "border-sky-400/60 bg-sky-500/18 text-sky-100"
                              : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/[0.18]"
                          }`}
                        >
                          {brand && (
                            <BrandMarkBadge
                              brand={brand}
                              size={16}
                              className="rounded-full shrink-0"
                            />
                          )}
                          <span>{c}</span>
                          {selected && (
                            <Check className="h-3 w-3 text-sky-300 shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Q4: Aches, Injuries or Movements to Avoid */}
      {step === 4 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-50">
              Any aches or exercises to skip?
            </h2>
            <p className="text-xs text-zinc-400">
              AI Coach &amp; Workout Builder will steer clear of aggravating movements.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {INJURY_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => toggleChip(injuries, setInjuries, opt, "None")}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-3 text-xs font-medium ${
                  injuries.includes(opt)
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                    : "border-white/[0.08] bg-white/[0.025] text-zinc-300"
                }`}
              >
                <span>{opt}</span>
                {injuries.includes(opt) && (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
          <p className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] text-zinc-400">
            <ShieldCheck className="h-3.5 w-3.5 mt-0.5 shrink-0 text-emerald-400" aria-hidden="true" />
            General workout preference only — if you have an active injury or medical condition, check with a GP or physio first.
          </p>
        </div>
      )}

      {/* Q5: Lifestyle & Biggest Blocker */}
      {step === 5 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-50">
              Daily routine &amp; biggest hurdle
            </h2>
            <p className="text-xs text-zinc-400">
              Helps dial in realistic calories and better coaching nudges.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs text-zinc-400">Outside the gym, most days you are...</p>
            <div className="space-y-1.5">
              {(
                [
                  { id: "desk", title: "Mostly sitting", desc: "Desk job, driving or studying" },
                  { id: "mixed", title: "Mix of both", desc: "Light walking, errands or hybrid work" },
                  { id: "on_feet", title: "On my feet all day", desc: "Active job, retail, trades, hospitality" },
                ] as const
              ).map((j) => (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => setJobActivity(j.id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left ${
                    jobActivity === j.id
                      ? "border-emerald-500/50 bg-emerald-500/15"
                      : "border-white/[0.08] bg-white/[0.025]"
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-zinc-100">{j.title}</p>
                    <p className="text-[11px] text-zinc-400">{j.desc}</p>
                  </div>
                  {jobActivity === j.id && <Check className="h-4 w-4 text-emerald-400" />}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-zinc-300 font-medium">What usually trips you up?</p>
              <span className="text-[10.5px] text-zinc-500">Pick as many as apply</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BLOCKER_OPTIONS.map((b) => {
                const selected = biggestBlockers.includes(b);
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => {
                      setBiggestBlockers((prev) => {
                        if (prev.includes(b)) {
                          const next = prev.filter((x) => x !== b);
                          return next.length > 0 ? next : prev;
                        }
                        return [...prev, b];
                      });
                    }}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-sky-400/60 bg-sky-500/18 text-sky-100"
                        : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/[0.16]"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3 text-sky-300" aria-hidden="true" />}
                    {b}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Step 6: Personalised Plan Summary */}
      {step === 6 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-4 space-y-1 text-center">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-300">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Ready for {name.trim() || "you"}
            </span>
            <h2 className="text-2xl font-semibold text-zinc-50 tabular-nums font-mono">
              {baseTargets.kcal} <span className="text-sm font-sans font-normal text-zinc-300">kcal / day</span>
            </h2>
            <p className="text-[11.5px] text-zinc-300">
              {goalLabel(goal)} · {formatWeight(parsedWeightKg, unit)} → {formatWeight(parsedTargetWeightKg, unit)} · {parsedAge}y · {parsedHeight}cm
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono">
            <div className="rounded-xl border border-white/[0.07] bg-black/40 p-3">
              <p className="text-base font-semibold text-emerald-400">{baseTargets.protein}g</p>
              <p className="text-[10px] font-sans text-zinc-500">Protein</p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-black/40 p-3">
              <p className="text-base font-semibold text-sky-400">{baseTargets.carbs}g</p>
              <p className="text-[10px] font-sans text-zinc-500">Carbs</p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-black/40 p-3">
              <p className="text-base font-semibold text-amber-400">{baseTargets.fat}g</p>
              <p className="text-[10px] font-sans text-zinc-500">Fat</p>
            </div>
          </div>

          <div className="space-y-1.5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-xs text-zinc-300">
            <p className="flex items-center gap-2">
              <Flame className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              Training day target: <strong className="font-mono text-zinc-100">{trainDayKcal} kcal</strong>
            </p>
            <p className="flex items-center gap-2">
              <Droplets className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              Daily water goal: <strong className="font-mono text-zinc-100">{(computedWaterMl / 1000).toFixed(1)}L</strong>
            </p>
            <p className="flex items-center gap-2">
              <Dumbbell className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              {daysPerWeek} days/wk · {experience} · {equipment.replace("_", " ")}
            </p>
            <p className="flex items-center gap-2">
              <UtensilsCrossed className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              {dietPrefs.join(", ")}{injuries[0] !== "None" ? ` · Avoiding: ${injuries.join(", ")}` : ""}
            </p>
          </div>

          {!isEdit && (
            <p className="text-[11px] leading-relaxed text-zinc-400 text-center">
              After submitting, your account sits as <strong className="text-amber-300">Waiting for approval</strong> until the admin taps Approve.
            </p>
          )}
        </div>
      )}

      {shownError && (
        <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {shownError}
        </p>
      )}

      {/* Navigation Buttons */}
      <div className="flex items-center gap-2 pt-1">
        {(step > (isEdit ? 1 : 0)) && (
          <button
            type="button"
            onClick={() => {
              setLocalError(null);
              setStep((s) => Math.max(isEdit ? 1 : 0, s - 1));
            }}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.09]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back
          </button>
        )}
        {step < 6 ? (
          <button
            type="button"
            onClick={handleNext}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            {step === 5 ? "See My Plan" : "Continue"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {isEdit ? "Save Preferences" : "Request Access & Save Plan"}
          </button>
        )}
      </div>
    </div>
  );
}

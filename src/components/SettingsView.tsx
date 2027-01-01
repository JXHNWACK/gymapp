"use client";

import React, { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Clock,
  Download,
  LogOut,
  RotateCcw,
  Ruler,
  ShieldCheck,
  ShieldX,
  Smartphone,
  Trophy,
  Users,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { calculateBaseTargets, goalLabel } from "@/lib/nutrition";
import { exportUserJson } from "@/lib/storage";
import { OnboardingWizard } from "./OnboardingWizard";
import { ModalDialog } from "./ui";
import {
  ActivityLevel,
  GoalType,
  SexType,
  UserData,
  UserProfile,
  WeightUnit,
} from "@/lib/types";

interface SettingsViewProps {
  user: UserData;
  allUsers: UserData[];
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onSwitchUser: (userId: string) => void;
  onSetUserApproval?: (userId: string, status: "approved" | "denied") => void;
  onOpenBodyProgress?: () => void;
  onSignOut: () => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  user,
  allUsers,
  onUpdateProfile,
  onSwitchUser,
  onSetUserApproval,
  onOpenBodyProgress,
  onSignOut,
  onResetDemoData,
}: SettingsViewProps) {
  const p = user.profile;
  const isAdmin = Boolean(p.isAdmin || p.id === "usr_wade");
  const otherUsers = allUsers.filter((u) => u.profile.id !== p.id);
  const pendingUsers = otherUsers.filter((u) => u.profile.approvalStatus === "pending");
  const managedUsers = otherUsers.filter((u) => u.profile.approvalStatus !== "pending");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);

  // Draft strings so users can freely clear, backspace & type decimals without snapping!
  const [nameDraft, setNameDraft] = useState(p.name);
  const [ageDraft, setAgeDraft] = useState(String(p.age));
  const [heightDraft, setHeightDraft] = useState(String(p.heightCm));
  const [weightDraft, setWeightDraft] = useState(
    p.unit === "lb" ? (p.currentWeightKg * 2.20462).toFixed(1) : String(p.currentWeightKg)
  );
  const [targetWeightDraft, setTargetWeightDraft] = useState(
    p.unit === "lb" ? (p.targetWeightKg * 2.20462).toFixed(1) : String(p.targetWeightKg)
  );
  const [waterDraft, setWaterDraft] = useState(String(p.dailyWaterGoalMl));

  const restTargets = calculateBaseTargets(p);
  const trainTargets = {
    kcal: restTargets.kcal + (p.trainingDayCarbShiftG || 0) * 4,
    protein: restTargets.protein,
    carbs: restTargets.carbs + (p.trainingDayCarbShiftG || 0),
    fat: restTargets.fat,
  };

  function patch(updates: Partial<UserProfile>) {
    onUpdateProfile(updates);
    setSavedMsg("Saved");
    window.setTimeout(() => setSavedMsg(null), 1400);
  }

  function commitNumber(
    raw: string,
    min: number,
    max: number,
    fallback: number,
    onValid: (n: number) => void,
    resetDraft: (v: string) => void
  ) {
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed)) {
      resetDraft(String(fallback));
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    onValid(clamped);
  }

  function handleExport() {
    const blob = new Blob([exportUserJson(user)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${BRAND.name}-${p.name.toLowerCase()}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5 fade-up max-w-2xl">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-mono text-base font-bold text-zinc-950"
            style={{ backgroundColor: p.accentHex }}
          >
            {p.avatarInitials}
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-50 truncate">
              {p.name}
            </h1>
            <p className="text-xs text-zinc-400 truncate">{p.email}</p>
          </div>
        </div>

        {savedMsg && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 px-3 py-1 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {savedMsg}
          </span>
        )}
      </header>

      {/* Daily Targets Comparison */}
      <section className="space-y-2">
        <div className="grid grid-cols-2 gap-3">
          <div className="surface-card rounded-2xl p-4 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
              Rest Day Target
            </p>
            <p className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
              {restTargets.kcal}
              <span className="ml-1 text-xs font-normal text-zinc-500">kcal</span>
            </p>
            <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
              <span className="text-emerald-400">{restTargets.protein}P</span> ·{" "}
              <span className="text-sky-400">{restTargets.carbs}C</span> ·{" "}
              <span className="text-amber-400">{restTargets.fat}F</span>
            </p>
          </div>

          <div className="surface-card rounded-2xl border-sky-500/25 p-4 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-sky-400">
              Training Day
            </p>
            <p className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
              {trainTargets.kcal}
              <span className="ml-1 text-xs font-normal text-zinc-500">kcal</span>
            </p>
            <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
              <span className="text-emerald-400">{trainTargets.protein}P</span> ·{" "}
              <span className="text-sky-400">{trainTargets.carbs}C</span> ·{" "}
              <span className="text-amber-400">{trainTargets.fat}F</span>
            </p>
          </div>
        </div>

        {p.manualTargets && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 text-[11px] text-emerald-200">
            <span>Using adjusted target from Weekly Check-In.</span>
            <button
              type="button"
              onClick={() => patch({ manualTargets: null })}
              className="font-semibold underline underline-offset-2 hover:text-white"
            >
              Reset to auto
            </button>
          </div>
        )}
      </section>

      {/* Admin Member Approvals */}
      {isAdmin && onSetUserApproval && (
        <section className="surface-card rounded-2xl p-5 space-y-4 border-amber-500/20">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Member approvals
            </h2>
            {pendingUsers.length > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {pendingUsers.length} pending
              </span>
            ) : (
              <span className="text-[11px] text-zinc-500">All caught up</span>
            )}
          </div>

          {pendingUsers.length > 0 && (
            <div className="space-y-2">
              {pendingUsers.map((u) => {
                const ob = u.profile.onboarding;
                return (
                  <div
                    key={u.profile.id}
                    className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold text-zinc-950"
                          style={{ backgroundColor: u.profile.accentHex }}
                        >
                          {u.profile.avatarInitials}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-zinc-100 truncate">
                            {u.profile.name}
                          </p>
                          <p className="text-[11px] text-zinc-400 truncate">
                            {u.profile.email}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSetUserApproval(u.profile.id, "approved")}
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetUserApproval(u.profile.id, "denied")}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
                        >
                          Deny
                        </button>
                      </div>
                    </div>
                    <p className="rounded-lg bg-black/30 px-2.5 py-1.5 text-[10.5px] text-zinc-300">
                      <strong className="text-emerald-300">{goalLabel(u.profile.goal)}</strong>{" "}
                      · {u.profile.age}y · {u.profile.heightCm}cm · {u.profile.currentWeightKg}→
                      {u.profile.targetWeightKg}kg
                      {ob ? ` · ${ob.daysPerWeek}d/wk · ${ob.dietPrefs.join("/")}` : ""}
                      {ob && ob.injuries[0] !== "None"
                        ? ` · Skip: ${ob.injuries.join(", ")}`
                        : ""}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {managedUsers.length > 0 ? (
            <div className="space-y-1.5 border-t border-white/[0.06] pt-3">
              <p className="text-[11px] font-medium text-zinc-500">Members</p>
              {managedUsers.map((u) => {
                const status = u.profile.approvalStatus ?? "approved";
                const isApprovedMember = status === "approved";
                return (
                  <div
                    key={u.profile.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold text-zinc-950"
                        style={{ backgroundColor: u.profile.accentHex }}
                      >
                        {u.profile.avatarInitials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-100 truncate">
                          {u.profile.name}
                        </p>
                        <p className="text-[10.5px] text-zinc-500 truncate">
                          {u.profile.email}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          isApprovedMember
                            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                            : "border-rose-500/25 bg-rose-500/10 text-rose-300"
                        }`}
                      >
                        {isApprovedMember ? (
                          <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                        ) : (
                          <ShieldX className="h-2.5 w-2.5" aria-hidden="true" />
                        )}
                        {isApprovedMember ? "Approved" : "Denied"}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onSetUserApproval(
                            u.profile.id,
                            isApprovedMember ? "denied" : "approved"
                          )
                        }
                        className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[10.5px] font-medium text-zinc-300 hover:bg-white/[0.09]"
                      >
                        {isApprovedMember ? "Deny" : "Approve"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            pendingUsers.length === 0 && (
              <p className="text-xs text-zinc-500">
                No pending requests right now. New sign-ups will appear here for you to approve or deny.
              </p>
            )
          )}
        </section>
      )}

      {/* 5-Question Coaching Profile */}
      <section className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Coaching &amp; health profile</h2>
            <p className="text-[11px] text-zinc-400">
              Used by AI Coach &amp; AI Workout Builder to tailor advice.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuizOpen(true)}
            className="shrink-0 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
          >
            {p.onboarding ? "Update answers" : "Set up (5 Qs)"}
          </button>
        </div>
        {p.onboarding && (
          <div className="flex flex-wrap gap-1.5 text-[10.5px]">
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-zinc-300 capitalize">
              {p.onboarding.experience} · {p.onboarding.daysPerWeek}d/wk
            </span>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-zinc-300 capitalize">
              {p.onboarding.equipment.replace("_", " ")}
            </span>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-zinc-300">
              {p.onboarding.dietPrefs.join(", ")}
            </span>
            {p.onboarding.injuries[0] !== "None" && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-200">
                Mindful: {p.onboarding.injuries.join(", ")}
              </span>
            )}
            <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 text-sky-200">
              Focus:{" "}
              {p.onboarding.biggestBlockers?.length
                ? p.onboarding.biggestBlockers.join(", ")
                : p.onboarding.biggestBlocker}
            </span>
          </div>
        )}
      </section>

      <ModalDialog
        open={quizOpen}
        onClose={() => setQuizOpen(false)}
        titleId="edit-quiz-title"
        title="Update Coaching Profile"
        subtitle="5 quick questions to dial in AI advice & workouts"
        maxWidthClass="max-w-md"
        fullMobile
      >
        <OnboardingWizard
          mode="edit"
          initialProfile={p}
          onCancel={() => setQuizOpen(false)}
          onComplete={(payload) => {
            patch({
              goal: payload.goal,
              activity: payload.activity,
              preferredChains: payload.preferredChains,
              dailyWaterGoalMl: payload.dailyWaterGoalMl,
              onboarding: payload.onboarding,
            });
            setQuizOpen(false);
          }}
        />
      </ModalDialog>

      {/* Main Goal & Smooth Draft Inputs */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Your goal &amp; details</h2>
          <span className="text-[11px] text-zinc-500">Tap outside any box to save</span>
        </div>

        <div className="space-y-2">
          <p className="text-xs text-zinc-400">What are you aiming for?</p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "cut", label: "Lose Fat" },
                { id: "maintain", label: "Maintain" },
                { id: "lean_bulk", label: "Build Muscle" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => patch({ goal: g.id as GoalType, manualTargets: null })}
                className={`rounded-xl border py-2.5 px-2 text-xs font-medium transition-colors ${
                  p.goal === g.id
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                    : "border-white/[0.08] bg-white/[0.02] text-zinc-300 hover:bg-white/[0.06]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="set-name" className="mb-1 block text-xs text-zinc-400">
              Display name
            </label>
            <input
              id="set-name"
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => {
                const clean = nameDraft.trim() || p.name;
                const initials =
                  clean
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() ?? "")
                    .join("") || "U";
                setNameDraft(clean);
                if (clean !== p.name) patch({ name: clean, avatarInitials: initials });
              }}
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div>
            <p className="mb-1 text-xs text-zinc-400">Weight unit</p>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.09] bg-black/45 p-1">
              {(["kg", "lb"] as WeightUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => patch({ unit: u })}
                  className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                    p.unit === u
                      ? "bg-white/[0.14] text-zinc-50"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {u === "kg" ? "kg (UK)" : "lb"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="set-age" className="mb-1 block text-[11px] text-zinc-400">
              Age
            </label>
            <input
              id="set-age"
              type="text"
              inputMode="numeric"
              value={ageDraft}
              onChange={(e) => setAgeDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
              onBlur={() =>
                commitNumber(
                  ageDraft,
                  14,
                  100,
                  p.age,
                  (n) => {
                    const rounded = Math.round(n);
                    setAgeDraft(String(rounded));
                    if (rounded !== p.age) patch({ age: rounded });
                  },
                  setAgeDraft
                )
              }
              placeholder="27"
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="set-sex" className="mb-1 block text-[11px] text-zinc-400">
              Sex
            </label>
            <select
              id="set-sex"
              value={p.sex}
              onChange={(e) => patch({ sex: e.target.value as SexType })}
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-2.5 py-2 text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-height" className="mb-1 block text-[11px] text-zinc-400">
              Height (cm)
            </label>
            <input
              id="set-height"
              type="text"
              inputMode="numeric"
              value={heightDraft}
              onChange={(e) =>
                setHeightDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 3))
              }
              onBlur={() =>
                commitNumber(
                  heightDraft,
                  120,
                  230,
                  p.heightCm,
                  (n) => {
                    const rounded = Math.round(n);
                    setHeightDraft(String(rounded));
                    if (rounded !== p.heightCm) patch({ heightCm: rounded });
                  },
                  setHeightDraft
                )
              }
              placeholder="180"
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="set-water" className="mb-1 block text-[11px] text-sky-400">
              Water (ml/day)
            </label>
            <input
              id="set-water"
              type="text"
              inputMode="numeric"
              value={waterDraft}
              onChange={(e) =>
                setWaterDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 5))
              }
              onBlur={() =>
                commitNumber(
                  waterDraft,
                  500,
                  8000,
                  p.dailyWaterGoalMl,
                  (n) => {
                    const rounded = Math.round(n);
                    setWaterDraft(String(rounded));
                    if (rounded !== p.dailyWaterGoalMl) patch({ dailyWaterGoalMl: rounded });
                  },
                  setWaterDraft
                )
              }
              placeholder="2800"
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="set-weight" className="mb-1 block text-[11px] text-zinc-400">
              Current weight ({p.unit})
            </label>
            <input
              id="set-weight"
              type="text"
              inputMode="decimal"
              value={weightDraft}
              onChange={(e) =>
                setWeightDraft(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))
              }
              onBlur={() => {
                const displayFallback =
                  p.unit === "lb" ? Number((p.currentWeightKg * 2.20462).toFixed(1)) : p.currentWeightKg;
                commitNumber(
                  weightDraft,
                  p.unit === "lb" ? 66 : 30,
                  p.unit === "lb" ? 600 : 270,
                  displayFallback,
                  (n) => {
                    const kg =
                      p.unit === "lb"
                        ? Math.round((n / 2.20462) * 10) / 10
                        : Math.round(n * 10) / 10;
                    setWeightDraft(String(Math.round(n * 10) / 10));
                    if (kg !== p.currentWeightKg) patch({ currentWeightKg: kg });
                  },
                  setWeightDraft
                );
              }}
              placeholder={p.unit === "lb" ? "180" : "82.4"}
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="set-target-weight" className="mb-1 block text-[11px] text-zinc-400">
              Goal weight ({p.unit})
            </label>
            <input
              id="set-target-weight"
              type="text"
              inputMode="decimal"
              value={targetWeightDraft}
              onChange={(e) =>
                setTargetWeightDraft(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))
              }
              onBlur={() => {
                const displayFallback =
                  p.unit === "lb" ? Number((p.targetWeightKg * 2.20462).toFixed(1)) : p.targetWeightKg;
                commitNumber(
                  targetWeightDraft,
                  p.unit === "lb" ? 66 : 30,
                  p.unit === "lb" ? 600 : 270,
                  displayFallback,
                  (n) => {
                    const kg =
                      p.unit === "lb"
                        ? Math.round((n / 2.20462) * 10) / 10
                        : Math.round(n * 10) / 10;
                    setTargetWeightDraft(String(Math.round(n * 10) / 10));
                    if (kg !== p.targetWeightKg) patch({ targetWeightKg: kg });
                  },
                  setTargetWeightDraft
                );
              }}
              placeholder={p.unit === "lb" ? "170" : "78.0"}
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="set-activity" className="mb-1 block text-[11px] text-zinc-400">
              How active are you?
            </label>
            <select
              id="set-activity"
              value={p.activity}
              onChange={(e) => patch({ activity: e.target.value as ActivityLevel })}
              className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-2.5 py-2 text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            >
              <option value="light">1–2 workouts / wk</option>
              <option value="moderate">3–4 workouts / wk</option>
              <option value="active">5–6 workouts / wk</option>
              <option value="very_active">Daily intense</option>
            </select>
          </div>
        </div>
      </section>

      {/* Notifications, Squad Privacy & Body Progress */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Bell className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Notifications &amp; privacy
          </h2>
          {onOpenBodyProgress && (
            <button
              type="button"
              onClick={onOpenBodyProgress}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.09]"
            >
              <Ruler className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              Body &amp; Photos
            </button>
          )}
        </div>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2.5 text-xs">
          <span className="flex items-center gap-2 text-zinc-200">
            <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            Show me on Squad weekly leaderboard (workouts, PRs &amp; water only)
          </span>
          <input
            type="checkbox"
            checked={Boolean(p.leaderboardOptIn)}
            onChange={(e) => patch({ leaderboardOptIn: e.target.checked })}
            className="h-4 w-4 accent-emerald-500"
          />
        </label>

        <div className="space-y-2">
          {(
            [
              { key: "squadAlerts", label: "Squad chat messages & PR drops" },
              { key: "approvalAlerts", label: "New sign-up approval requests" },
              { key: "eveningNudge", label: "Evening protein & water nudge" },
            ] as const
          ).map((item) => {
            const prefs = p.notifPrefs ?? {
              squadAlerts: true,
              approvalAlerts: isAdmin,
              eveningNudge: false,
            };
            return (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-white/[0.015] px-3 py-2 text-xs text-zinc-300"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={prefs[item.key]}
                  onChange={(e) =>
                    patch({
                      notifPrefs: { ...prefs, [item.key]: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={async () => {
              if (typeof window === "undefined" || !("Notification" in window)) {
                setSavedMsg("Alerts unsupported");
                return;
              }
              const perm = await Notification.requestPermission();
              if (perm === "granted") {
                try {
                  const reg = await navigator.serviceWorker?.getRegistration();
                  if (reg) {
                    await reg.showNotification(`${BRAND.name} alerts active`, {
                      body: "You're set for Squad PRs, approvals & reminders.",
                      icon: "/icon-192.png",
                    });
                  } else {
                    new Notification(`${BRAND.name} alerts active`, {
                      body: "You're set for Squad PRs, approvals & reminders.",
                    });
                  }
                  setSavedMsg("Test alert sent");
                } catch {
                  setSavedMsg("Permission granted");
                }
              } else {
                setSavedMsg("Blocked in browser");
              }
              window.setTimeout(() => setSavedMsg(null), 2000);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/12 px-3 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/20"
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            Enable &amp; test phone alert
          </button>
          <span className="text-[10.5px] text-zinc-500">
            Background closed-app push unlocks once hosted on Railway HTTPS with VAPID keys.
          </span>
        </div>
      </section>

      {/* Put on Your Phone */}
      <section className="surface-card rounded-2xl p-5 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Smartphone className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          Put this app on your phone
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2 text-xs text-zinc-300">
          <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3 space-y-1">
            <p className="font-semibold text-zinc-100">iPhone (Safari)</p>
            <p className="text-zinc-400">
              Tap the <strong className="text-zinc-200">Share</strong> button at the bottom, then{" "}
              <strong className="text-zinc-200">Add to Home Screen</strong>.
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3 space-y-1">
            <p className="font-semibold text-zinc-100">Android (Chrome)</p>
            <p className="text-zinc-400">
              Tap the <strong className="text-zinc-200">⋮ menu</strong>, then{" "}
              <strong className="text-zinc-200">Add to Home screen</strong>.
            </p>
          </div>
        </div>
      </section>

      {/* Switch Profile & Data */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Users className="h-4 w-4 text-zinc-400" aria-hidden="true" />
          Switch profile &amp; backup
        </h2>
        <div className="flex flex-wrap gap-2">
          {allUsers.map((u) => {
            const st = u.profile.approvalStatus ?? "approved";
            return (
              <button
                key={u.profile.id}
                type="button"
                onClick={() => onSwitchUser(u.profile.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                  u.profile.id === user.profile.id
                    ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
                    : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08]"
                }`}
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold text-zinc-950"
                  style={{ backgroundColor: u.profile.accentHex }}
                >
                  {u.profile.avatarInitials}
                </span>
                <span>{u.profile.name}</span>
                {st !== "approved" && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                      st === "pending"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {st}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Save backup file
          </button>

          {confirmReset ? (
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                setConfirmReset(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200"
            >
              Tap again to confirm reset
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.08]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset sample data
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </section>
    </div>
  );
}

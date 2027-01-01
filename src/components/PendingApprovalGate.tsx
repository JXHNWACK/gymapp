"use client";

import React from "react";
import { Clock, Dumbbell, Flame, LogOut, ShieldX, UtensilsCrossed } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { calculateBaseTargets, goalLabel } from "@/lib/nutrition";
import { UserProfile } from "@/lib/types";
import { BrandMark } from "./ui";

export function PendingApprovalGate({
  profile,
  onSignOut,
}: {
  profile: UserProfile;
  onSignOut: () => void;
}) {
  const isDenied = profile.approvalStatus === "denied";
  const targets = calculateBaseTargets(profile);
  const ob = profile.onboarding;

  return (
    <div className="min-h-[100dvh] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-sm space-y-5 fade-up">
        <div className="flex flex-col items-center gap-2 text-center">
          <BrandMark size={38} />
          <span className="text-lg font-semibold tracking-tight text-zinc-100 lowercase">
            {BRAND.name}
          </span>
        </div>

        <div className="surface-card rounded-3xl p-6 text-center space-y-4">
          <span
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border ${
              isDenied
                ? "border-rose-500/30 bg-rose-500/12 text-rose-300"
                : "border-amber-500/30 bg-amber-500/12 text-amber-300"
            }`}
          >
            {isDenied ? (
              <ShieldX className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Clock className="h-5 w-5" aria-hidden="true" />
            )}
          </span>

          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold text-zinc-50">
              {isDenied ? "Access not approved" : "Waiting for approval"}
            </h1>
            <p className="text-xs leading-relaxed text-zinc-400">
              {isDenied
                ? `Sorry ${profile.name}, this account wasn't approved by the group admin.`
                : `Hey ${profile.name} — your account (${profile.email}) and personalised plan are saved. Once the admin taps Approve, the full app unlocks automatically.`}
            </p>
          </div>

          {!isDenied && (
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3.5 text-left space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-300">
                  Your saved plan
                </span>
                <span className="font-mono text-[11px] font-semibold text-zinc-100">
                  {goalLabel(profile.goal)}
                </span>
              </div>
              <div className="space-y-1 text-[11.5px] text-zinc-300">
                <p className="flex items-center gap-2">
                  <Flame className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  <strong className="font-mono text-zinc-50">{targets.kcal} kcal</strong>{" "}
                  · <span className="font-mono text-emerald-300">{targets.protein}g P</span>{" "}
                  · <span className="font-mono text-sky-300">{targets.carbs}g C</span>{" "}
                  · <span className="font-mono text-amber-300">{targets.fat}g F</span>
                </p>
                {ob && (
                  <>
                    <p className="flex items-center gap-2">
                      <Dumbbell className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                      {ob.daysPerWeek} days/wk · {ob.experience} · {ob.equipment.replace("_", " ")}
                    </p>
                    <p className="flex items-center gap-2">
                      <UtensilsCrossed className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                      {ob.dietPrefs.join(", ")}
                      {ob.injuries.length > 0 && ob.injuries[0] !== "None"
                        ? ` · Skip: ${ob.injuries.join(", ")}`
                        : ""}
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.09]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Sign In
          </button>
        </div>
      </div>
    </div>
  );
}

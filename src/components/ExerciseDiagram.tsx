"use client";

import React from "react";
import { ExerciseDefinition } from "@/lib/types";

/**
 * Clean Fitbod/Hevy-style vector movement & posture guide (SVG) over a subtle
 * dark gym studio backdrop. Respects prefers-reduced-motion automatically.
 */
export function ExerciseDiagram({
  exercise,
  bgImage,
}: {
  exercise: ExerciseDefinition;
  bgImage: string;
}) {
  const g = exercise.swapGroup;
  const isPress = g === "horizontal_press" || g === "incline_press" || g === "chest_fly";
  const isVerticalPress = g === "vertical_press" || g === "lateral_raise";
  const isPull = g === "vertical_pull";
  const isRow = g === "horizontal_pull" || g === "rear_delt";
  const isSquat = g === "squat_pattern" || g === "quad_iso" || g === "unilateral_leg";
  const isHinge = g === "hinge_pattern" || g === "ham_iso";
  const isArms = g === "bicep_curl" || g === "tricep_iso";

  const direction =
    isPress || isVerticalPress
      ? "DRIVE UP · CONTROL DOWN"
      : isPull
      ? "ELBOWS DOWN · FULL STRETCH"
      : isRow
      ? "PULL BACK · SQUEEZE LATS"
      : isSquat
      ? "BRACE · SIT DOWN · DRIVE"
      : isHinge
      ? "HIPS BACK · NEUTRAL SPINE"
      : isArms
      ? "ELBOWS LOCKED · FULL ARC"
      : "CURL RIBCAGE · CONTROL";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0b0d10]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={bgImage}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover opacity-22"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/55 to-[#09090b]/40" />

      <div className="relative flex flex-col items-center justify-center px-4 py-6">
        <svg
          viewBox="0 0 280 156"
          className="h-auto w-full max-w-[300px]"
          role="img"
          aria-label={`${exercise.name} movement path diagram`}
        >
          {/* Subtle studio grid */}
          <line x1="20" y1="138" x2="260" y2="138" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
          <line x1="20" y1="90" x2="260" y2="90" stroke="rgba(255,255,255,0.04)" strokeDasharray="3 5" />

          {/* Movement guide arrow */}
          {isPress ? (
            <>
              {/* Flat/Incline bench */}
              <rect x="65" y="96" width="128" height="8" rx="4" fill="#27272a" />
              <line x1="82" y1="104" x2="82" y2="138" stroke="#3f3f46" strokeWidth="5" strokeLinecap="round" />
              <line x1="176" y1="104" x2="176" y2="138" stroke="#3f3f46" strokeWidth="5" strokeLinecap="round" />
              {/* Athlete lying */}
              <circle cx="88" cy="80" r="10" fill="#a1a1aa" />
              <line x1="99" y1="86" x2="165" y2="88" stroke="#d4d4d8" strokeWidth="9" strokeLinecap="round" />
              <line x1="165" y1="88" x2="195" y2="108" stroke="#71717a" strokeWidth="8" strokeLinecap="round" />
              <line x1="195" y1="108" x2="198" y2="136" stroke="#71717a" strokeWidth="7" strokeLinecap="round" />
              {/* Highlighted chest muscle */}
              <ellipse cx="122" cy="84" rx="14" ry="6" fill="#10b981" fillOpacity="0.85" />
              {/* Animated bar path */}
              <g className="motion-safe:animate-bounce" style={{ animationDuration: "2.6s" }}>
                <line x1="122" y1="80" x2="122" y2="42" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
                <circle cx="122" cy="40" r="12" fill="none" stroke="#10b981" strokeWidth="3.5" />
                <circle cx="122" cy="40" r="4" fill="#f4f4f5" />
              </g>
              <path d="M150 68 L150 38 M145 43 L150 37 L155 43" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : isVerticalPress ? (
            <>
              <rect x="115" y="102" width="50" height="8" rx="4" fill="#27272a" />
              <line x1="125" y1="110" x2="125" y2="138" stroke="#3f3f46" strokeWidth="5" />
              <line x1="155" y1="110" x2="155" y2="138" stroke="#3f3f46" strokeWidth="5" />
              <circle cx="140" cy="54" r="10" fill="#a1a1aa" />
              <line x1="140" y1="66" x2="140" y2="100" stroke="#d4d4d8" strokeWidth="11" strokeLinecap="round" />
              <circle cx="123" cy="68" r="6" fill="#10b981" />
              <circle cx="157" cy="68" r="6" fill="#10b981" />
              <line x1="122" y1="68" x2="108" y2="38" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
              <line x1="158" y1="68" x2="172" y2="38" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
              <rect x="96" y="30" width="24" height="8" rx="3" fill="#f4f4f5" />
              <rect x="160" y="30" width="24" height="8" rx="3" fill="#f4f4f5" />
              <path d="M196 64 L196 34 M191 39 L196 33 L201 39" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : isPull ? (
            <>
              {/* Pulldown frame */}
              <line x1="140" y1="14" x2="140" y2="44" stroke="#71717a" strokeWidth="2" strokeDasharray="3 3" />
              <line x1="94" y1="42" x2="186" y2="42" stroke="#f4f4f5" strokeWidth="4" strokeLinecap="round" />
              <rect x="116" y="108" width="48" height="8" rx="4" fill="#27272a" />
              <circle cx="140" cy="62" r="10" fill="#a1a1aa" />
              <line x1="140" y1="74" x2="140" y2="108" stroke="#d4d4d8" strokeWidth="11" strokeLinecap="round" />
              <path d="M126 76 L140 100 L154 76 Z" fill="#10b981" fillOpacity="0.8" />
              <line x1="125" y1="74" x2="102" y2="44" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
              <line x1="155" y1="74" x2="178" y2="44" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
              <path d="M204 42 L204 76 M199 71 L204 77 L209 71" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : isRow ? (
            <>
              {/* Row machine pad */}
              <line x1="108" y1="62" x2="108" y2="138" stroke="#3f3f46" strokeWidth="6" strokeLinecap="round" />
              <line x1="122" y1="72" x2="152" y2="104" stroke="#d4d4d8" strokeWidth="10" strokeLinecap="round" />
              <circle cx="116" cy="56" r="10" fill="#a1a1aa" />
              <ellipse cx="132" cy="82" rx="11" ry="7" fill="#10b981" fillOpacity="0.88" transform="rotate(42 132 82)" />
              <line x1="152" y1="104" x2="165" y2="136" stroke="#71717a" strokeWidth="8" strokeLinecap="round" />
              {/* Cable handle pulling back */}
              <line x1="56" y1="78" x2="128" y2="82" stroke="#71717a" strokeWidth="2.5" strokeDasharray="4 4" />
              <line x1="128" y1="76" x2="162" y2="84" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
              <path d="M162 66 L192 66 M187 61 L193 66 L187 71" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : isSquat ? (
            <>
              {/* Side-view squat */}
              <circle cx="122" cy="48" r="10" fill="#a1a1aa" />
              <line x1="126" y1="59" x2="146" y2="92" stroke="#d4d4d8" strokeWidth="10" strokeLinecap="round" />
              <line x1="146" y1="92" x2="112" y2="104" stroke="#10b981" strokeWidth="9" strokeLinecap="round" />
              <line x1="112" y1="104" x2="126" y2="136" stroke="#a1a1aa" strokeWidth="8" strokeLinecap="round" />
              <circle cx="128" cy="60" r="12" fill="none" stroke="#10b981" strokeWidth="3.5" />
              <circle cx="128" cy="60" r="3.5" fill="#f4f4f5" />
              <path d="M180 56 L180 96 M175 91 L180 97 L185 91 M175 61 L180 55 L185 61" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : isHinge ? (
            <>
              {/* Side-view RDL */}
              <circle cx="176" cy="54" r="10" fill="#a1a1aa" />
              <line x1="166" y1="59" x2="118" y2="74" stroke="#d4d4d8" strokeWidth="10" strokeLinecap="round" />
              <line x1="118" y1="74" x2="128" y2="136" stroke="#10b981" strokeWidth="9" strokeLinecap="round" />
              <line x1="160" y1="62" x2="152" y2="108" stroke="#f4f4f5" strokeWidth="4.5" strokeLinecap="round" />
              <circle cx="152" cy="112" r="11" fill="none" stroke="#10b981" strokeWidth="3.5" />
              <path d="M110 74 L82 74 M87 69 L81 74 L87 79" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : isArms ? (
            <>
              <circle cx="140" cy="40" r="10" fill="#a1a1aa" />
              <line x1="140" y1="52" x2="140" y2="100" stroke="#d4d4d8" strokeWidth="11" strokeLinecap="round" />
              <line x1="136" y1="100" x2="132" y2="136" stroke="#71717a" strokeWidth="8" strokeLinecap="round" />
              <line x1="144" y1="100" x2="148" y2="136" stroke="#71717a" strokeWidth="8" strokeLinecap="round" />
              <line x1="144" y1="56" x2="146" y2="82" stroke="#10b981" strokeWidth="7" strokeLinecap="round" />
              <line x1="146" y1="82" x2="176" y2="66" stroke="#10b981" strokeWidth="5.5" strokeLinecap="round" />
              <circle cx="179" cy="64" r="5" fill="#f4f4f5" />
              <path d="M188 92 A28 28 0 0 0 186 54" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" />
            </>
          ) : (
            <>
              {/* Core crunch */}
              <circle cx="164" cy="68" r="9.5" fill="#a1a1aa" />
              <path d="M156 76 Q136 86 124 114" fill="none" stroke="#10b981" strokeWidth="10" strokeLinecap="round" />
              <line x1="124" y1="114" x2="96" y2="134" stroke="#71717a" strokeWidth="8" strokeLinecap="round" />
              <line x1="164" y1="68" x2="188" y2="30" stroke="#71717a" strokeWidth="2.5" strokeDasharray="4 4" />
              <path d="M178 96 L156 112 M157 105 L155 113 L163 112" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
        </svg>

        <span className="mt-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.1em] text-emerald-300">
          {direction}
        </span>
      </div>
    </div>
  );
}

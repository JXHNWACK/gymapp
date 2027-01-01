"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Dumbbell,
  ExternalLink,
  Pause,
  Play,
  PlayCircle,
} from "lucide-react";
import { getExerciseGuide } from "@/lib/exercise-guides";
import { ExerciseDefinition } from "@/lib/types";
import { ModalDialog } from "./ui";

export function ExerciseGuideModal({
  exercise,
  onClose,
}: {
  exercise: ExerciseDefinition | null;
  onClose: () => void;
}) {
  const [frameIdx, setFrameIdx] = useState<0 | 1>(0);
  const [playing, setPlaying] = useState(true);
  const [viewMode, setViewMode] = useState<"demo" | "video">("demo");
  const guide = exercise ? getExerciseGuide(exercise) : null;

  useEffect(() => {
    if (!exercise || !playing || viewMode !== "demo") return;
    const t = setInterval(() => {
      setFrameIdx((prev) => (prev === 0 ? 1 : 0));
    }, 1150);
    return () => clearInterval(t);
  }, [exercise, playing, viewMode]);

  return (
    <ModalDialog
      open={Boolean(exercise)}
      onClose={() => {
        setViewMode("demo");
        setFrameIdx(0);
        setPlaying(true);
        onClose();
      }}
      titleId="exercise-guide-title"
      title={exercise?.name ?? "Exercise Guide"}
      subtitle={
        exercise
          ? `${exercise.muscle}${
              exercise.secondaryMuscles.length
                ? ` · ${exercise.secondaryMuscles.join(", ")}`
                : ""
            } · ${exercise.equipment}`
          : undefined
      }
      maxWidthClass="max-w-lg"
      fullMobile
    >
      {exercise && guide && (
        <div className="space-y-4">
          {/* Switch between animated photo loop & inline YouTube video (when available) */}
          {guide.embedId && (
            <div className="grid grid-cols-2 rounded-xl border border-white/[0.08] bg-black/40 p-1">
              <button
                type="button"
                onClick={() => setViewMode("demo")}
                className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "demo"
                    ? "bg-white/[0.12] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Animated Demo
              </button>
              <button
                type="button"
                onClick={() => setViewMode("video")}
                className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "video"
                    ? "bg-white/[0.12] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Video Tutorial
              </button>
            </div>
          )}

          {viewMode === "video" && guide.embedId ? (
            <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-black aspect-video">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${guide.embedId}?rel=0&modestbranding=1`}
                title={`${exercise.name} tutorial`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-black">
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-950">
                {/* Both frames preloaded so switching Start ↔ Peak is instantaneous */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={guide.frames[0]}
                  alt={`${exercise.name} start position`}
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 brightness-95 contrast-105 ${
                    frameIdx === 0 ? "opacity-100" : "opacity-0"
                  }`}
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={guide.frames[1]}
                  alt={`${exercise.name} peak position`}
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 brightness-95 contrast-105 ${
                    frameIdx === 1 ? "opacity-100" : "opacity-0"
                  }`}
                />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-3">
                  <div className="flex items-center gap-1.5">
                    {([0, 1] as const).map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setFrameIdx(idx);
                        }}
                        className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider backdrop-blur transition-colors ${
                          frameIdx === idx
                            ? "bg-emerald-500 text-zinc-950"
                            : "bg-black/60 text-zinc-200 border border-white/15"
                        }`}
                      >
                        {idx === 0 ? "Start" : "Finish"}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    aria-label={playing ? "Pause form animation" : "Play form animation"}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/65 text-zinc-100 backdrop-blur"
                  >
                    {playing ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5 ml-0.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-zinc-200">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/10 px-2.5 py-1">
              <Dumbbell className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              {exercise.defaultSets} × {exercise.defaultReps}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/10 px-2.5 py-1">
              <Clock className="h-3 w-3 text-sky-400" aria-hidden="true" />
              {guide.tempo}
            </span>
          </div>

          <section className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-400">
              How to perform it
            </h2>
            <ol className="space-y-2">
              {guide.steps.map((step, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-xs leading-relaxed text-zinc-200"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 font-mono text-[11px] font-semibold text-emerald-300">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <p>
              <strong className="font-semibold text-amber-100">Avoid:</strong> {guide.avoid}
            </p>
          </div>

          <a
            href={guide.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            More video guides on YouTube
            <ExternalLink className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
          </a>
        </div>
      )}
    </ModalDialog>
  );
}

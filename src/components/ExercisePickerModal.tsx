"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  PlayCircle,
  Plus,
  Search,
  Video,
} from "lucide-react";
import { getExerciseGuide, getExerciseImage } from "@/lib/exercise-guides";
import { EXERCISES } from "@/lib/exercises";
import { ExerciseDefinition, MuscleGroup } from "@/lib/types";
import { ModalDialog } from "./ui";

interface ExercisePickerModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  customExercises?: ExerciseDefinition[];
  addedIds?: string[];
  initialMuscle?: MuscleGroup | "All";
  onPickExercise: (ex: ExerciseDefinition) => void;
  onInspectExercise: (ex: ExerciseDefinition) => void;
  onCreateCustom?: () => void;
}

const MUSCLE_FILTERS: Array<MuscleGroup | "All"> = [
  "All",
  "Chest",
  "Back",
  "Shoulders",
  "Quads",
  "Hamstrings",
  "Glutes",
  "Biceps",
  "Triceps",
  "Core",
];

export function ExercisePickerModal({
  open,
  onClose,
  title = "Pick Exercises",
  subtitle = "Tap any photo to preview form, or + Add to build your session.",
  customExercises = [],
  addedIds = [],
  initialMuscle = "All",
  onPickExercise,
  onInspectExercise,
  onCreateCustom,
}: ExercisePickerModalProps) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<MuscleGroup | "All">(initialMuscle);

  const allExercises = useMemo(
    () => [...customExercises, ...EXERCISES],
    [customExercises]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allExercises.filter((ex) => {
      if (muscle !== "All" && ex.muscle !== muscle) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [allExercises, muscle, query]);

  const addedCount = addedIds.length;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="exercise-picker-title"
      title={title}
      subtitle={subtitle}
      maxWidthClass="max-w-2xl"
      fullMobile
    >
      <div className="space-y-3.5">
        {/* Search bar */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bench, squat, cable, machine..."
            className="w-full rounded-xl border border-white/[0.12] bg-black/50 py-2.5 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        {/* Muscle group chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scroll-fade-x pr-4">
          {MUSCLE_FILTERS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMuscle(m)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                muscle === m
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                  : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:border-white/[0.16] hover:text-zinc-200"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Visual Exercise Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.1] p-6 text-center space-y-2">
            <p className="text-sm text-zinc-300">No matching exercises.</p>
            {onCreateCustom && (
              <button
                type="button"
                onClick={onCreateCustom}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create custom exercise
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {filtered.map((ex) => {
              const guide = getExerciseGuide(ex);
              const isAdded = addedIds.includes(ex.id);
              const hasVideo = Boolean(guide.embedId);
              return (
                <article
                  key={ex.id}
                  className={`group flex items-center gap-3 rounded-2xl border p-2.5 transition-colors ${
                    isAdded
                      ? "border-emerald-500/35 bg-emerald-500/[0.06]"
                      : "border-white/[0.08] bg-white/[0.025] hover:border-white/[0.16] hover:bg-white/[0.04]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onInspectExercise(ex)}
                    aria-label={`Preview form for ${ex.name}`}
                    className="relative h-16 w-[4.75rem] shrink-0 overflow-hidden rounded-xl border border-white/[0.12] bg-zinc-900"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getExerciseImage(ex)}
                      alt={ex.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <PlayCircle className="h-5 w-5 text-white drop-shadow" aria-hidden="true" />
                    </span>
                    {hasVideo && (
                      <span
                        title="Includes form video"
                        className="absolute bottom-1 right-1 inline-flex items-center rounded bg-black/75 px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-wide text-emerald-300"
                      >
                        <Video className="h-2.5 w-2.5 mr-0.5" aria-hidden="true" />
                        HD
                      </span>
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => onInspectExercise(ex)}
                      className="block w-full text-left"
                    >
                      <p className="text-xs font-semibold text-zinc-100 leading-snug line-clamp-2 group-hover:text-emerald-300 transition-colors">
                        {ex.name}
                      </p>
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-zinc-400">
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-medium text-zinc-300">
                        {ex.muscle}
                      </span>
                      <span>{ex.equipment}</span>
                      <span className="font-mono text-zinc-500">
                        {ex.defaultSets}×{ex.defaultReps}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPickExercise(ex)}
                    className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                      isAdded
                        ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                        : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Add</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {/* Sticky footer bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
          {onCreateCustom ? (
            <button
              type="button"
              onClick={onCreateCustom}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              + Create custom machine
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/[0.1] px-4 py-2 text-xs font-semibold text-zinc-100 hover:bg-white/[0.16]"
          >
            Done{addedCount > 0 ? ` (${addedCount})` : ""}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

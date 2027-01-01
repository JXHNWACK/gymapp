"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Ruler,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { formatShortDate, toIsoDate } from "@/lib/nutrition";
import { createId } from "@/lib/storage";
import {
  BodyMeasurementEntry,
  ProgressPhotoEntry,
  ProgressPhotoFeedback,
  UserData,
} from "@/lib/types";
import { ProgressLineChart } from "./Charts";
import { ModalDialog } from "./ui";

interface BodyProgressModalProps {
  open: boolean;
  onClose: () => void;
  user: UserData;
  initialTab?: "measure" | "photos";
  onAddMeasurement: (entry: BodyMeasurementEntry) => void;
  onDeleteMeasurement: (id: string) => void;
  onAddPhoto: (photo: ProgressPhotoEntry) => void;
  onUpdatePhotoFeedback: (photoId: string, feedback: ProgressPhotoFeedback) => void;
  onDeletePhoto: (id: string) => void;
}

async function compressProgressPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode image"));
      img.onload = () => {
        const maxW = 800;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.74));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function FeedbackCard({
  feedback,
  heading,
  onReassess,
  loading,
}: {
  feedback: ProgressPhotoFeedback;
  heading: string;
  onReassess?: () => void;
  loading?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.045] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-zinc-50">{heading}</p>
            <p className="font-mono text-[10px] text-zinc-500">
              {feedback.source === "gemini" ? "Gemini Vision" : "Preview"} ·{" "}
              {formatShortDate(feedback.assessedAt.slice(0, 10))}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-emerald-500/35 bg-black/50 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-300">
            Est. BF: {feedback.estimatedBfRange}
          </span>
          {onReassess && (
            <button
              type="button"
              disabled={loading}
              onClick={onReassess}
              aria-label="Re-assess photo"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-zinc-400 hover:text-zinc-100 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-zinc-200">{feedback.summary}</p>

      {feedback.comparisonHighlights && feedback.comparisonHighlights.length > 0 && (
        <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] p-3 space-y-1.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-sky-300">
            What changed (Before → After)
          </p>
          <ul className="space-y-1 text-[11.5px] text-zinc-200">
            {feedback.comparisonHighlights.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2">
        {feedback.strengths.length > 0 && (
          <div className="rounded-xl border border-white/[0.07] bg-black/35 p-3 space-y-1.5">
            <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-emerald-300">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Strengths
            </p>
            <ul className="space-y-1 text-[11px] text-zinc-300">
              {feedback.strengths.map((s, i) => (
                <li key={i}>• {s}</li>
              ))}
            </ul>
          </div>
        )}
        {feedback.focusAreas.length > 0 && (
          <div className="rounded-xl border border-white/[0.07] bg-black/35 p-3 space-y-1.5">
            <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-amber-300">
              <Target className="h-3 w-3" aria-hidden="true" />
              Focus Next
            </p>
            <ul className="space-y-1 text-[11px] text-zinc-300">
              {feedback.focusAreas.map((f, i) => (
                <li key={i}>• {f}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {feedback.postureAndSymmetry.length > 0 && (
        <div className="text-[11px] text-zinc-400 space-y-1">
          <p className="font-medium text-zinc-300">Posture &amp; balance:</p>
          {feedback.postureAndSymmetry.map((p, i) => (
            <p key={i}>— {p}</p>
          ))}
        </div>
      )}

      <p className="border-t border-white/[0.07] pt-2 text-[10.5px] text-zinc-500 leading-relaxed">
        <strong className="text-zinc-400">Photo tip:</strong> {feedback.photoQualityTip}{" "}
        Visual estimate only — lighting, pump, and hydration affect accuracy (not medical advice).
      </p>
    </div>
  );
}

export function BodyProgressModal({
  open,
  onClose,
  user,
  initialTab = "measure",
  onAddMeasurement,
  onDeleteMeasurement,
  onAddPhoto,
  onUpdatePhotoFeedback,
  onDeletePhoto,
}: BodyProgressModalProps) {
  const [tab, setTab] = useState<"measure" | "photos">(initialTab);
  const [waist, setWaist] = useState("");
  const [chest, setChest] = useState("");
  const [arms, setArms] = useState("");
  const [thighs, setThighs] = useState("");
  const [angle, setAngle] = useState<"front" | "side" | "back">("front");
  const [photoNote, setPhotoNote] = useState("");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const [assessingId, setAssessingId] = useState<string | null>(null);
  const [comparingAi, setComparingAi] = useState(false);
  const [compareFeedback, setCompareFeedback] = useState<ProgressPhotoFeedback | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const measurements = useMemo(
    () =>
      [...(user.measurements ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [user.measurements]
  );

  const latestWaist = useMemo(
    () => measurements.find((m) => m.waistCm !== undefined)?.waistCm,
    [measurements]
  );

  const waistChart = useMemo(
    () =>
      [...measurements]
        .filter((m) => m.waistCm !== undefined)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-12)
        .map((m) => ({ label: m.date.slice(5), value: m.waistCm! })),
    [measurements]
  );

  const photos = useMemo(
    () =>
      [...(user.progressPhotos ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [user.progressPhotos]
  );

  const activePhoto = activePhotoId
    ? photos.find((p) => p.id === activePhotoId) ?? null
    : null;

  function saveMeasurement(e: React.FormEvent) {
    e.preventDefault();
    const w = parseFloat(waist);
    const c = parseFloat(chest);
    const a = parseFloat(arms);
    const t = parseFloat(thighs);
    if (
      !Number.isFinite(w) &&
      !Number.isFinite(c) &&
      !Number.isFinite(a) &&
      !Number.isFinite(t)
    ) {
      return;
    }
    onAddMeasurement({
      id: createId("bm"),
      date: toIsoDate(),
      waistCm: Number.isFinite(w) ? Math.round(w * 10) / 10 : undefined,
      chestCm: Number.isFinite(c) ? Math.round(c * 10) / 10 : undefined,
      armsCm: Number.isFinite(a) ? Math.round(a * 10) / 10 : undefined,
      thighsCm: Number.isFinite(t) ? Math.round(t * 10) / 10 : undefined,
    });
    setWaist("");
    setChest("");
    setArms("");
    setThighs("");
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setAiError("Please pick an image under 12 MB.");
      return;
    }
    try {
      const dataUrl = await compressProgressPhoto(file);
      const id = createId("pp");
      onAddPhoto({
        id,
        date: toIsoDate(),
        angle,
        note: photoNote.trim() || undefined,
        dataUrl,
      });
      setPhotoNote("");
      setActivePhotoId(id);
      setAiError(null);
    } catch {
      setAiError("Could not read that image. Try another photo.");
    }
  }

  async function assessSinglePhoto(photo: ProgressPhotoEntry) {
    setAssessingId(photo.id);
    setAiError(null);
    try {
      const res = await fetch("/api/progress/assess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          imageDataUrl: photo.dataUrl,
          angle: photo.angle,
          goal: user.profile.goal,
          unit: user.profile.unit,
          currentWeightKg: user.profile.currentWeightKg,
          targetWeightKg: user.profile.targetWeightKg,
          heightCm: user.profile.heightCm,
          waistCm: latestWaist,
        }),
      });
      const json = (await res.json()) as ProgressPhotoFeedback & { error?: string };
      if (!res.ok || json.error) {
        setAiError(json.error || "Could not analyse photo right now.");
        return;
      }
      onUpdatePhotoFeedback(photo.id, json);
      setActivePhotoId(photo.id);
    } catch {
      setAiError("Connection hiccup — please try assessing again.");
    } finally {
      setAssessingId(null);
    }
  }

  async function assessComparison(before: ProgressPhotoEntry, after: ProgressPhotoEntry) {
    setComparingAi(true);
    setAiError(null);
    try {
      const res = await fetch("/api/progress/assess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "compare",
          beforeImageDataUrl: before.dataUrl,
          afterImageDataUrl: after.dataUrl,
          beforeDate: before.date,
          afterDate: after.date,
          angle: after.angle,
          goal: user.profile.goal,
          unit: user.profile.unit,
          currentWeightKg: user.profile.currentWeightKg,
          targetWeightKg: user.profile.targetWeightKg,
          heightCm: user.profile.heightCm,
          waistCm: latestWaist,
        }),
      });
      const json = (await res.json()) as ProgressPhotoFeedback & { error?: string };
      if (!res.ok || json.error) {
        setAiError(json.error || "Could not compare photos right now.");
        return;
      }
      setCompareFeedback(json);
    } catch {
      setAiError("Connection hiccup — please try again.");
    } finally {
      setComparingAi(false);
    }
  }

  function toggleCompare(id: string) {
    setCompareFeedback(null);
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  const compared = compareIds
    .map((id) => photos.find((p) => p.id === id))
    .filter((p): p is ProgressPhotoEntry => Boolean(p))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="body-progress-title"
      title="Body & Progress"
      subtitle="Private to your profile — never shared in Squad"
      maxWidthClass="max-w-xl"
      fullMobile
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] text-zinc-400">
          <Lock className="h-3.5 w-3.5 mt-0.5 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>
            Photos stay private on this device and are sent for AI assessment{" "}
            <strong className="text-zinc-200">only when you tap Assess with AI</strong>.
          </span>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-white/[0.08] bg-black/40 p-1">
          <button
            type="button"
            onClick={() => setTab("measure")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
              tab === "measure" ? "bg-white/[0.12] text-zinc-50" : "text-zinc-400"
            }`}
          >
            <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
            Measurements
          </button>
          <button
            type="button"
            onClick={() => setTab("photos")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
              tab === "photos" ? "bg-white/[0.12] text-zinc-50" : "text-zinc-400"
            }`}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            Photos &amp; AI ({photos.length})
          </button>
        </div>

        {tab === "measure" ? (
          <div className="space-y-4">
            <form
              onSubmit={saveMeasurement}
              className="surface-card rounded-2xl p-4 space-y-3"
            >
              <p className="text-xs font-semibold text-zinc-100">Log today (cm)</p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  { id: "m-waist", label: "Waist", val: waist, set: setWaist, ph: "84" },
                  { id: "m-chest", label: "Chest", val: chest, set: setChest, ph: "102" },
                  { id: "m-arms", label: "Arms", val: arms, set: setArms, ph: "36" },
                  { id: "m-thighs", label: "Thighs", val: thighs, set: setThighs, ph: "58" },
                ].map((f) => (
                  <div key={f.id}>
                    <label htmlFor={f.id} className="mb-1 block text-[10.5px] text-zinc-400">
                      {f.label}
                    </label>
                    <input
                      id={f.id}
                      type="text"
                      inputMode="decimal"
                      value={f.val}
                      onChange={(e) => f.set(e.target.value.replace(/[^\d.]/g, "").slice(0, 5))}
                      placeholder={f.ph}
                      className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-2.5 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Save measurements
              </button>
            </form>

            {waistChart.length >= 2 && (
              <div className="surface-card rounded-2xl p-4 space-y-2">
                <p className="text-xs font-semibold text-zinc-200">Waist trend (cm)</p>
                <ProgressLineChart data={waistChart} unit="cm" height={130} />
              </div>
            )}

            {measurements.length === 0 ? (
              <p className="text-center text-xs text-zinc-500 py-4">
                No measurements logged yet. Weekly waist check-ins work best.
              </p>
            ) : (
              <ul className="space-y-2">
                {measurements.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
                  >
                    <div className="space-y-0.5">
                      <p className="font-mono text-[11px] text-zinc-400">
                        {formatShortDate(m.date)}
                      </p>
                      <p className="font-mono text-xs text-zinc-100 tabular-nums">
                        {m.waistCm !== undefined && `Waist ${m.waistCm}cm  `}
                        {m.chestCm !== undefined && `Chest ${m.chestCm}cm  `}
                        {m.armsCm !== undefined && `Arms ${m.armsCm}cm  `}
                        {m.thighsCm !== undefined && `Thighs ${m.thighsCm}cm`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteMeasurement(m.id)}
                      aria-label="Delete measurement"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Upload Panel */}
            <div className="surface-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex gap-1 rounded-lg border border-white/[0.08] bg-black/40 p-0.5">
                  {(["front", "side", "back"] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAngle(a)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize ${
                        angle === a ? "bg-white/[0.14] text-zinc-50" : "text-zinc-400"
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={photoNote}
                  onChange={(e) => setPhotoNote(e.target.value)}
                  placeholder="Optional note (e.g. Week 4 morning)"
                  className="min-w-0 flex-1 rounded-lg border border-white/[0.09] bg-black/45 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                />
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Upload {angle} progress photo
              </button>
              <p className="text-[10.5px] text-zinc-500 text-center">
                Best results: same morning light, relaxed pose, chest to waist visible.
              </p>
            </div>

            {aiError && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {aiError}
              </p>
            )}

            {/* Focused Single Photo + AI Assessment */}
            {activePhoto && (
              <div className="surface-card rounded-2xl p-3.5 space-y-3 border-white/[0.12]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-zinc-100 capitalize">
                      {activePhoto.angle} Check-In · {formatShortDate(activePhoto.date)}
                    </p>
                    {activePhoto.note && (
                      <p className="text-[11px] text-zinc-400">{activePhoto.note}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePhotoId(null)}
                    className="text-[11px] text-zinc-400 hover:text-zinc-100"
                  >
                    Close
                  </button>
                </div>

                <div className="overflow-hidden rounded-xl border border-white/[0.1] bg-black/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activePhoto.dataUrl}
                    alt={`${activePhoto.angle} progress check-in`}
                    className="mx-auto max-h-72 w-auto object-contain"
                  />
                </div>

                {activePhoto.aiFeedback ? (
                  <FeedbackCard
                    feedback={activePhoto.aiFeedback}
                    heading="AI Physique Feedback"
                    onReassess={() => void assessSinglePhoto(activePhoto)}
                    loading={assessingId === activePhoto.id}
                  />
                ) : (
                  <button
                    type="button"
                    disabled={assessingId === activePhoto.id}
                    onClick={() => void assessSinglePhoto(activePhoto)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-60"
                  >
                    {assessingId === activePhoto.id ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Assessing photo with AI...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        Assess with AI
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Side-by-Side Comparison + AI Compare */}
            {compared.length === 2 && (
              <div className="surface-card rounded-2xl p-3.5 space-y-3 border-sky-500/30">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-sky-300">
                    Side-by-side compare
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCompareIds([]);
                      setCompareFeedback(null);
                    }}
                    className="text-[11px] text-zinc-400 hover:text-zinc-100"
                  >
                    Clear
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {compared.map((p, idx) => (
                    <div key={p.id} className="space-y-1">
                      <div className="relative overflow-hidden rounded-xl border border-white/[0.1]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p.dataUrl}
                          alt={`${p.angle} check-in`}
                          className="aspect-[3/4] w-full object-cover"
                        />
                        <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase text-zinc-100">
                          {idx === 0 ? "Before" : "After"}
                        </span>
                      </div>
                      <p className="text-center font-mono text-[10px] text-zinc-400">
                        {formatShortDate(p.date)} · {p.angle}
                      </p>
                    </div>
                  ))}
                </div>

                {compareFeedback ? (
                  <FeedbackCard
                    feedback={compareFeedback}
                    heading="AI Progress Comparison"
                    onReassess={() => void assessComparison(compared[0], compared[1])}
                    loading={comparingAi}
                  />
                ) : (
                  <button
                    type="button"
                    disabled={comparingAi}
                    onClick={() => void assessComparison(compared[0], compared[1])}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400 disabled:opacity-60"
                  >
                    {comparingAi ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Comparing progress with AI...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        Compare Progress with AI
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Photo Timeline Grid */}
            {photos.length === 0 ? (
              <p className="text-center text-xs text-zinc-500 py-4">
                Upload a photo to get supportive AI physique feedback, or upload 2 to compare side by side.
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] text-zinc-500">
                  Tap a photo to view/assess, or select 2 using <strong className="text-zinc-300">Compare</strong>.
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {photos.map((p) => {
                    const selected = compareIds.includes(p.id);
                    const isAssessing = assessingId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`relative overflow-hidden rounded-xl border bg-zinc-950 ${
                          selected
                            ? "border-sky-400 ring-1 ring-sky-400/40"
                            : activePhotoId === p.id
                            ? "border-emerald-400/70"
                            : "border-white/[0.08]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActivePhotoId(p.id)}
                          className="block w-full text-left"
                        >
                          <div className="relative">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.dataUrl}
                              alt={`${p.angle} progress photo`}
                              className="aspect-[3/4] w-full object-cover"
                            />
                            {p.aiFeedback && (
                              <span className="absolute left-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-full bg-black/75 border border-emerald-500/40 px-2 py-0.5 text-[9.5px] font-semibold text-emerald-300">
                                <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                                AI Ready
                              </span>
                            )}
                          </div>
                          <div className="p-2 pb-1">
                            <p className="font-mono text-[10px] text-zinc-300">
                              {formatShortDate(p.date)} · {p.angle}
                            </p>
                            {p.note && (
                              <p className="text-[10px] text-zinc-500 truncate">{p.note}</p>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-1 px-2 pb-2">
                          <button
                            type="button"
                            disabled={isAssessing}
                            onClick={() => void assessSinglePhoto(p)}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                          >
                            {isAssessing ? (
                              <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                            )}
                            {p.aiFeedback ? "AI" : "Assess"}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompare(p.id)}
                            className={`rounded-lg border px-2 py-1 text-[10px] font-medium ${
                              selected
                                ? "border-sky-400 bg-sky-500/20 text-sky-200"
                                : "border-white/[0.1] bg-white/[0.04] text-zinc-300"
                            }`}
                          >
                            {selected ? "Picked" : "Compare"}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (activePhotoId === p.id) setActivePhotoId(null);
                            setCompareIds((prev) => prev.filter((x) => x !== p.id));
                            onDeletePhoto(p.id);
                          }}
                          aria-label="Delete progress photo"
                          className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-zinc-300 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ModalDialog>
  );
}

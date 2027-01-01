"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Camera,
  Check,
  Copy,
  Droplets,
  Dumbbell,
  Flame,
  Loader2,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  UtensilsCrossed,
  Zap,
} from "lucide-react";
import { getTargetsForDate, sumMacros, toIsoDate } from "@/lib/nutrition";
import { createId } from "@/lib/storage";
import {
  CoachMessage,
  MealLogEntry,
  SuggestedMealAction,
  UserData,
} from "@/lib/types";
import { BrandAvatar } from "./BrandAvatar";
import { MarkdownLite } from "./ui";

interface CoachViewProps {
  user: UserData;
  pendingPrompt?: string | null;
  onClearPendingPrompt?: () => void;
  onAppendMessages: (msgs: CoachMessage[]) => void;
  onClearChat: () => void;
  onOpenFoodLog: () => void;
  onOpenTrain: () => void;
  onQuickLogSuggestedMeal: (entry: MealLogEntry, messageId: string, mealId: string) => void;
}

const STARTER_CARDS = [
  {
    title: "Close my macros",
    subtitle: "Best dinner for what's left today",
    prompt: "What should I eat tonight to hit my remaining calories and protein?",
    icon: Flame,
    tone: "text-emerald-400 bg-emerald-500/12 border-emerald-500/20",
  },
  {
    title: "UK Eat-Out Guide",
    subtitle: "Nando's, Pret, Wagamama or Popeyes",
    prompt: "Give me the best high-protein order at Nando's UK, Pret, or Wagamama for my macros left today.",
    icon: UtensilsCrossed,
    tone: "text-sky-400 bg-sky-500/12 border-sky-500/20",
  },
  {
    title: "Pre-workout fuel",
    subtitle: "Fast energy 60 mins before lifting",
    prompt: "What's a quick supermarket pre-workout snack under 350 kcal?",
    icon: Zap,
    tone: "text-amber-400 bg-amber-500/12 border-amber-500/20",
  },
  {
    title: "Lift check-in",
    subtitle: "Review strength & what to add next",
    prompt: "Review my recent logged lifts and tell me where to push weight next.",
    icon: TrendingUp,
    tone: "text-violet-300 bg-violet-500/12 border-violet-500/20",
  },
] as const;

export function CoachView({
  user,
  pendingPrompt,
  onClearPendingPrompt,
  onAppendMessages,
  onClearChat,
  onOpenFoodLog,
  onOpenTrain,
  onQuickLogSuggestedMeal,
}: CoachViewProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [geminiActive, setGeminiActive] = useState<boolean | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const dispatchedRef = useRef<string | null>(null);

  const today = toIsoDate();
  const todayMeals = user.meals.filter((m) => m.date === today);
  const consumed = sumMacros(todayMeals);
  const waterMl = user.waterByDate[today] ?? 0;
  const { targets, isTrainingDay, plannedDay } = getTargetsForDate(
    user.profile,
    user.plan,
    today
  );

  const remKcal = Math.max(0, Math.round(targets.kcal - consumed.kcal));
  const remP = Math.max(0, Math.round(targets.protein - consumed.protein));
  const hasUserMessages = user.coachMessages.some((m) => m.role === "user");

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d: { geminiConfigured?: boolean }) =>
        setGeminiActive(Boolean(d.geminiConfigured))
      )
      .catch(() => setGeminiActive(null));
  }, []);

  async function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const history = user.coachMessages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMsg: CoachMessage = {
      id: createId("cm"),
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    onAppendMessages([userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          history,
          context: {
            profile: user.profile,
            consumed,
            targets,
            isTrainingDay,
            plannedToday: plannedDay,
            recentSessions: [...user.sessions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 10),
            todayMeals,
            todayMealsCount: todayMeals.length,
            checkIn: user.checkInsByDate?.[today]
              ? {
                  steps: user.checkInsByDate[today].steps,
                  sleepHours: user.checkInsByDate[today].sleepHours,
                  energy: user.checkInsByDate[today].energy,
                }
              : undefined,
          },
        }),
      });
      const json = (await res.json()) as {
        reply?: string;
        suggestedMeals?: SuggestedMealAction[];
        source?: "gemini" | "local";
      };
      onAppendMessages([
        {
          id: createId("cm"),
          role: "assistant",
          content:
            json.reply ||
            "I couldn't answer that just now—try asking again in a moment.",
          createdAt: new Date().toISOString(),
          source: json.source ?? "local",
          suggestedMeals: json.suggestedMeals,
        },
      ]);
    } catch {
      onAppendMessages([
        {
          id: createId("cm"),
          role: "assistant",
          content: "Connection hiccup—please send that again.",
          createdAt: new Date().toISOString(),
          source: "local",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function copyReply(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  }

  function startVoiceInput() {
    type SpeechRec = {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      onAppendMessages([
        {
          id: createId("cm"),
          role: "assistant",
          content: "Voice input isn't supported in this browser—try Chrome or Safari on iPhone.",
          createdAt: new Date().toISOString(),
          source: "local",
        },
      ]);
      return;
    }
    const rec = new SR();
    rec.lang = "en-GB";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) setInput((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || loading) return;

    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 900;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          const ctx = c.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, c.width, c.height);
            resolve(c.toDataURL("image/jpeg", 0.78));
          } else {
            resolve(String(reader.result));
          }
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });

    const userPrompt = input.trim() || "What's the best pick / macros for this photo?";
    onAppendMessages([
      {
        id: createId("cm"),
        role: "user",
        content: userPrompt,
        imageDataUrl: dataUrl,
        createdAt: new Date().toISOString(),
      },
    ]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/coach-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl: dataUrl,
          prompt: userPrompt,
          remainingKcal: remKcal,
          remainingProtein: remP,
          isTrainingDay,
        }),
      });
      const json = (await res.json()) as {
        reply?: string;
        suggestedMeals?: SuggestedMealAction[];
        source?: "gemini" | "local";
        error?: string;
      };
      onAppendMessages([
        {
          id: createId("cm"),
          role: "assistant",
          content: json.reply || json.error || "Couldn't read that photo—try again.",
          suggestedMeals: json.suggestedMeals,
          source: json.source ?? "local",
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch {
      onAppendMessages([
        {
          id: createId("cm"),
          role: "assistant",
          content: "Couldn't upload the photo right now.",
          source: "local",
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (pendingPrompt && dispatchedRef.current !== pendingPrompt) {
      dispatchedRef.current = pendingPrompt;
      void sendPrompt(pendingPrompt);
      onClearPendingPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [user.coachMessages.length, loading]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 fade-up h-full min-h-0 lg:h-[calc(100dvh-4.25rem)] lg:min-h-[520px]">
      {/* Refined Minimal Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.18)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-zinc-50 leading-tight">
              AI Coach
            </h1>
            <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  geminiActive ? "bg-emerald-400" : "bg-zinc-500"
                }`}
                aria-hidden="true"
              />
              {geminiActive ? "Gemini 2.5 · Live context" : "Ready"}
            </p>
          </div>
        </div>

        {hasUserMessages && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-zinc-400 transition-colors hover:border-white/[0.15] hover:text-zinc-100"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            New chat
          </button>
        )}
      </header>

      {/* Whisper-quiet Live Telemetry Context Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.025] px-2.5 py-1 font-mono text-[10.5px] text-zinc-300 tabular-nums">
          <Flame className="h-3 w-3 text-emerald-400" aria-hidden="true" />
          {remKcal} kcal left
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.025] px-2.5 py-1 font-mono text-[10.5px] text-zinc-300 tabular-nums">
          <span className="text-emerald-400 font-semibold">{remP}g</span> P left
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.025] px-2.5 py-1 font-mono text-[10.5px] text-zinc-300 tabular-nums">
          <Dumbbell className="h-3 w-3 text-sky-400" aria-hidden="true" />
          {isTrainingDay ? plannedDay?.label ?? "Training" : "Rest Day"}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.025] px-2.5 py-1 font-mono text-[10.5px] text-zinc-300 tabular-nums">
          <Droplets className="h-3 w-3 text-sky-400" aria-hidden="true" />
          {(waterMl / 1000).toFixed(1)}L
        </span>
      </div>

      {/* Editorial Conversation Canvas — expands generously to fill viewport */}
      <div className="surface-card flex flex-1 flex-col rounded-2xl px-4 py-4 sm:px-6 sm:py-5 overflow-y-auto space-y-5 min-h-0">
        {user.coachMessages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] space-y-2 rounded-2xl rounded-br-md border border-white/[0.1] bg-white/[0.08] px-3.5 py-2 text-[12.5px] leading-[1.48] text-zinc-100">
                {m.imageDataUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={m.imageDataUrl}
                    alt="Attached food, menu, or fridge"
                    className="max-h-44 w-full rounded-xl object-cover border border-white/10"
                  />
                )}
                <p>{m.content}</p>
              </div>
            </div>
          ) : (
            <article key={m.id} className="flex items-start gap-2.5">
              <span
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                aria-hidden="true"
              >
                <Sparkles className="h-3 w-3" />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <MarkdownLite text={m.content} compact />

                {/* 1-Tap Add to Diary meal cards */}
                {m.suggestedMeals && m.suggestedMeals.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {m.suggestedMeals.map((sm) => (
                      <div
                        key={sm.id}
                        className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-black/35 p-2 pr-2.5"
                      >
                        <BrandAvatar
                          brand={sm.brand}
                          name={sm.name}
                          size={34}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[11.5px] font-semibold text-zinc-100 truncate">
                            {sm.brand ? `${sm.brand} · ` : ""}
                            {sm.name}
                          </p>
                          <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                            {Math.round(sm.macros.kcal)} kcal ·{" "}
                            <span className="text-emerald-400">{Math.round(sm.macros.protein)}P</span>{" "}
                            <span className="text-sky-400">{Math.round(sm.macros.carbs)}C</span>{" "}
                            <span className="text-amber-400">{Math.round(sm.macros.fat)}F</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={sm.logged}
                          onClick={() =>
                            onQuickLogSuggestedMeal(
                              {
                                id: createId("meal"),
                                date: today,
                                slot: sm.slot,
                                name: sm.name,
                                brand: sm.brand,
                                source: "ai_estimate",
                                servings: 1,
                                servingLabel: sm.servingLabel,
                                macros: sm.macros,
                                loggedAt: new Date().toISOString(),
                              },
                              m.id,
                              sm.id
                            )
                          }
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10.5px] font-semibold transition-colors ${
                            sm.logged
                              ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                              : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                          }`}
                        >
                          {sm.logged ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Added
                            </>
                          ) : (
                            <>
                              <Plus className="h-3 w-3" aria-hidden="true" />
                              Add
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => void copyReply(m.id, m.content)}
                    className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 text-[10px] text-zinc-500 transition-colors hover:border-white/[0.12] hover:text-zinc-300"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="h-2.5 w-2.5 text-emerald-400" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-2.5 w-2.5" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenFoodLog}
                    className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 text-[10px] text-zinc-500 transition-colors hover:border-emerald-500/30 hover:text-emerald-300"
                  >
                    <Search className="h-2.5 w-2.5" aria-hidden="true" />
                    Log a food
                  </button>
                  <button
                    type="button"
                    onClick={onOpenTrain}
                    className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 text-[10px] text-zinc-500 transition-colors hover:border-sky-500/30 hover:text-sky-300"
                  >
                    <Dumbbell className="h-2.5 w-2.5" aria-hidden="true" />
                    Open Train
                  </button>
                  {m.source && (
                    <span className="ml-auto font-mono text-[9.5px] uppercase tracking-wider text-zinc-600">
                      {m.source === "gemini" ? "Gemini" : "Local"}
                    </span>
                  )}
                </div>
              </div>
            </article>
          )
        )}

        {/* Premium 2x2 Starter Prompt Grid on fresh chat */}
        {!hasUserMessages && !loading && (
          <div className="grid gap-2 sm:grid-cols-2 pt-2">
            {STARTER_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => void sendPrompt(card.prompt)}
                  className="group flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-left transition-colors hover:border-white/[0.16] hover:bg-white/[0.045]"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${card.tone}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-zinc-100 group-hover:text-white">
                      {card.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">
                      {card.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            </span>
            <span className="text-[12px] text-zinc-400">
              Reviewing today&apos;s meals &amp; lift diary...
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Sleek Glass Composer Dock with Photo + Voice */}
      <div className="shrink-0 space-y-1.5">
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handlePhotoSelected(e)}
          className="hidden"
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="surface-elevated flex items-center gap-1.5 rounded-2xl p-1.5 pl-2 transition-colors focus-within:border-emerald-500/45 focus-within:ring-1 focus-within:ring-emerald-500/20"
        >
          <button
            type="button"
            disabled={loading}
            onClick={() => photoInputRef.current?.click()}
            aria-label="Attach meal, menu, or fridge photo"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-emerald-300"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={startVoiceInput}
            aria-label={listening ? "Listening..." : "Speak message"}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
              listening
                ? "bg-rose-500/20 text-rose-300"
                : "text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100"
            }`}
          >
            {listening ? (
              <MicOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? "Listening..." : "Ask, speak, or snap a menu..."}
            enterKeyHint="send"
            className="min-w-0 flex-1 bg-transparent py-1.5 text-[13px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950 transition-colors hover:bg-emerald-400 disabled:bg-white/[0.06] disabled:text-zinc-600"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
        <p className="px-1 text-center text-[10px] text-zinc-600">
          Knows today&apos;s food log, targets &amp; recent lifts · General coaching, not medical advice
        </p>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  BarChart3,
  CalendarPlus,
  Camera,
  Dumbbell,
  Flame,
  Trophy,
  Users,
} from "lucide-react";
import {
  addDays,
  estimate1RM,
  formatWeight,
  getDayIndexMondayFirst,
  toIsoDate,
} from "@/lib/nutrition";
import { createId } from "@/lib/storage";
import { GroupChatMessage, UserData, WorkoutPlanDay } from "@/lib/types";

interface SquadViewProps {
  user: UserData;
  allUsers: UserData[];
  messages: GroupChatMessage[];
  onSendMessage: (msg: GroupChatMessage) => void;
  onToggleReaction: (msgId: string, emoji: string) => void;
  onVotePoll: (msgId: string, optionId: string) => void;
  onImportSharedWorkout: (planDay: WorkoutPlanDay) => void;
  onMarkRead: () => void;
}

const REACTION_EMOJIS = ["🔥", "💪", "👏", "🏆"] as const;

async function compressChatPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode"));
      img.onload = () => {
        const maxW = 720;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function computeWaterStreak(waterByDate: Record<string, number>, goalMl: number): number {
  const today = toIsoDate();
  let streak = 0;
  for (let i = 0; i < 30; i++) {
    const d = addDays(today, -i);
    const val = waterByDate[d] ?? 0;
    if (val >= Math.max(1000, goalMl * 0.75)) {
      streak += 1;
    } else if (i === 0) {
      // Allow today still in progress
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function SquadView({
  user,
  allUsers,
  messages,
  onSendMessage,
  onToggleReaction,
  onVotePoll,
  onImportSharedWorkout,
  onMarkRead,
}: SquadViewProps) {
  const [text, setText] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showBoard, setShowBoard] = useState(false);
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("Who's hitting the gym tonight?");
  const [pollOpt1, setPollOpt1] = useState("I'm in");
  const [pollOpt2, setPollOpt2] = useState("Tomorrow");
  const [pollOpt3, setPollOpt3] = useState("Rest day");
  const bottomRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  const approvedMembers = useMemo(
    () =>
      allUsers.filter(
        (u) => (u.profile.approvalStatus ?? "approved") === "approved"
      ),
    [allUsers]
  );

  // Weekly leaderboard (opt-in only; never exposes food or bodyweight!)
  const leaderboard = useMemo(() => {
    const today = toIsoDate();
    const monday = addDays(today, -getDayIndexMondayFirst(today));
    return approvedMembers
      .filter((u) => Boolean(u.profile.leaderboardOptIn))
      .map((u) => {
        const weekSessions = u.sessions.filter((s) => s.date >= monday);
        const prs = weekSessions.reduce((acc, s) => acc + (s.prCount || 0), 0);
        const waterStreak = computeWaterStreak(
          u.waterByDate,
          u.profile.dailyWaterGoalMl || 2500
        );
        return {
          id: u.profile.id,
          name: u.profile.name,
          initials: u.profile.avatarInitials,
          accent: u.profile.accentHex,
          workouts: weekSessions.length,
          prs,
          waterStreak,
          score: weekSessions.length * 10 + prs * 5 + waterStreak * 2,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [approvedMembers]);

  // Best PR for quick share
  const bestPr = useMemo(() => {
    let best: { name: string; weightKg: number; reps: number; est1RM: number } | null = null;
    for (const s of user.sessions) {
      for (const ex of s.exercises) {
        for (const st of ex.sets) {
          if (!st.completed || st.type === "warmup") continue;
          const est = estimate1RM(st.weightKg, st.reps);
          if (!best || est > best.est1RM) {
            best = { name: ex.name, weightKg: st.weightKg, reps: st.reps, est1RM: est };
          }
        }
      }
    }
    return best;
  }, [user.sessions]);

  const shareableWorkout = useMemo(
    () => user.plan.find((d) => !d.isRest && d.exercises.length > 0) ?? null,
    [user.plan]
  );

  // Mark squad read when open / new messages arrive
  useEffect(() => {
    onMarkRead();
  }, [messages.length, onMarkRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  function send(payload?: {
    text?: string;
    sharedCard?: GroupChatMessage["sharedCard"];
    photoDataUrl?: string;
    poll?: GroupChatMessage["poll"];
  }) {
    const clean = (payload?.text ?? text).trim();
    if (!clean && !payload?.sharedCard && !payload?.photoDataUrl && !payload?.poll) return;
    onSendMessage({
      id: createId("gc"),
      userId: user.profile.id,
      userName: user.profile.name,
      avatarInitials: user.profile.avatarInitials,
      accentHex: user.profile.accentHex,
      text:
        clean ||
        (payload?.sharedCard?.kind === "pr"
          ? "Dropped a PR!"
          : payload?.photoDataUrl
          ? "Gym check-in"
          : payload?.poll
          ? payload.poll.question
          : "Shared a workout!"),
      createdAt: new Date().toISOString(),
      sharedCard: payload?.sharedCard,
      photoDataUrl: payload?.photoDataUrl,
      poll: payload?.poll,
      reactions: {},
    });
    if (!payload?.sharedCard && !payload?.photoDataUrl && !payload?.poll) setText("");
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await compressChatPhoto(file);
      send({ text: text.trim() || "Session check-in", photoDataUrl: dataUrl });
      setText("");
    } catch {
      // ignore invalid image
    }
  }

  function handleSendPoll(e: React.FormEvent) {
    e.preventDefault();
    const opts = [pollOpt1, pollOpt2, pollOpt3]
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label, idx) => ({ id: `opt_${idx}_${Date.now()}`, label, votes: [] }));
    if (!pollQuestion.trim() || opts.length < 2) return;
    send({
      text: pollQuestion.trim(),
      poll: { question: pollQuestion.trim(), options: opts },
    });
    setShowPollForm(false);
  }

  function formatTime(iso: string) {
    try {
      return new Date(iso).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 fade-up h-full min-h-0 lg:h-[calc(100dvh-4.25rem)] lg:min-h-[520px]">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/12 text-sky-300">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-zinc-50 leading-tight">
              Squad Chat
            </h1>
            <p className="text-[11px] text-zinc-500">
              {approvedMembers.length} approved · Food &amp; weight stay private
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBoard((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              showBoard
                ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                : "border-white/[0.1] bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]"
            }`}
          >
            <Trophy className="h-3 w-3 text-amber-400" aria-hidden="true" />
            <span className="hidden sm:inline">Leaderboard</span>
          </button>
          <div className="flex -space-x-2">
            {approvedMembers.slice(0, 4).map((m) => (
              <span
                key={m.profile.id}
                title={m.profile.name}
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#09090b] font-mono text-[10px] font-bold text-zinc-950"
                style={{ backgroundColor: m.profile.accentHex }}
              >
                {m.profile.avatarInitials}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* Collapsible Weekly Leaderboard (opt-in only) */}
      {showBoard && (
        <section className="surface-card rounded-2xl p-3.5 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              This week&apos;s streaks
            </p>
            <span className="text-[10px] text-zinc-500">Opt-in via Settings</span>
          </div>
          {leaderboard.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No one opted in yet. Turn on &ldquo;Weekly Squad leaderboard&rdquo; in Settings.
            </p>
          ) : (
            <div className="space-y-1.5">
              {leaderboard.map((row, idx) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-black/30 border border-white/[0.06] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-4 font-mono text-[11px] font-bold text-zinc-400">
                      {idx + 1}
                    </span>
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold text-zinc-950"
                      style={{ backgroundColor: row.accent }}
                    >
                      {row.initials}
                    </span>
                    <span className="font-medium text-zinc-100 truncate">{row.name}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-300 tabular-nums shrink-0">
                    <span>{row.workouts} wkt</span>
                    <span className="text-emerald-400">{row.prs} PR</span>
                    <span className="text-sky-400">{row.waterStreak}d H₂O</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Quick Share Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scroll-fade-x shrink-0">
        {bestPr && (
          <button
            type="button"
            onClick={() =>
              send({
                text: `New top set on ${bestPr.name}!`,
                sharedCard: {
                  kind: "pr",
                  title: bestPr.name,
                  subtitle: `${formatWeight(bestPr.weightKg, user.profile.unit)} × ${bestPr.reps} · est. 1RM ${formatWeight(bestPr.est1RM, user.profile.unit)}`,
                },
              })
            }
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
          >
            <Trophy className="h-3 w-3" aria-hidden="true" />
            Share PR
          </button>
        )}
        {shareableWorkout && (
          <button
            type="button"
            onClick={() =>
              send({
                text: `Try my ${shareableWorkout.label} workout`,
                sharedCard: {
                  kind: "workout",
                  title: shareableWorkout.label,
                  subtitle: `${shareableWorkout.exercises.length} exercises · ~${shareableWorkout.estimatedMin} min`,
                  planDay: shareableWorkout,
                },
              })
            }
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20"
          >
            <Dumbbell className="h-3 w-3" aria-hidden="true" />
            Share Workout
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowPollForm((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-[11px] font-medium text-violet-200 hover:bg-violet-500/20"
        >
          <BarChart3 className="h-3 w-3" aria-hidden="true" />
          Gym Poll
        </button>
      </div>

      {/* Poll composer */}
      {showPollForm && (
        <form
          onSubmit={handleSendPoll}
          className="surface-card rounded-2xl p-3.5 space-y-2 shrink-0"
        >
          <input
            type="text"
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder="Ask the squad (e.g. Legs at 6pm?)"
            className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 text-xs text-zinc-100"
          />
          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              value={pollOpt1}
              onChange={(e) => setPollOpt1(e.target.value)}
              placeholder="Option 1"
              className="rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-[11px] text-zinc-100"
            />
            <input
              type="text"
              value={pollOpt2}
              onChange={(e) => setPollOpt2(e.target.value)}
              placeholder="Option 2"
              className="rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-[11px] text-zinc-100"
            />
            <input
              type="text"
              value={pollOpt3}
              onChange={(e) => setPollOpt3(e.target.value)}
              placeholder="Option 3"
              className="rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-[11px] text-zinc-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPollForm(false)}
              className="text-[11px] text-zinc-400 px-2 py-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-zinc-950"
            >
              Post Poll
            </button>
          </div>
        </form>
      )}

      {/* Group Chat Stream */}
      <div className="surface-card flex flex-1 flex-col rounded-2xl px-4 py-4 sm:px-5 overflow-y-auto space-y-4 min-h-0">
        {messages.length === 0 ? (
          <div className="m-auto text-center space-y-1">
            <p className="text-sm font-medium text-zinc-200">Quiet in here</p>
            <p className="text-xs text-zinc-500">Drop a message or share your latest PR.</p>
          </div>
        ) : (
          messages.map((m) => {
            const isMe = m.userId === user.profile.id;
            const totalPollVotes = m.poll
              ? m.poll.options.reduce((s, o) => s + o.votes.length, 0)
              : 0;
            return (
              <div
                key={m.id}
                className={`flex items-start gap-2.5 ${isMe ? "flex-row-reverse" : ""}`}
              >
                <span
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold text-zinc-950"
                  style={{ backgroundColor: m.accentHex }}
                >
                  {m.avatarInitials}
                </span>

                <div className={`max-w-[82%] space-y-1.5 ${isMe ? "items-end flex flex-col" : ""}`}>
                  <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                    <span className="font-medium text-zinc-300">{m.userName}</span>
                    <span className="font-mono">{formatTime(m.createdAt)}</span>
                  </div>

                  <div
                    className={`rounded-2xl px-3.5 py-2 text-[12.5px] leading-[1.48] ${
                      isMe
                        ? "rounded-tr-md border border-emerald-500/25 bg-emerald-500/15 text-zinc-100"
                        : "rounded-tl-md border border-white/[0.08] bg-white/[0.04] text-zinc-200"
                    }`}
                  >
                    <p>{m.text}</p>

                    {m.photoDataUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={m.photoDataUrl}
                        alt="Squad check-in photo"
                        className="mt-2 max-h-60 w-auto rounded-xl border border-white/[0.1] object-cover"
                      />
                    )}

                    {m.poll && (
                      <div className="mt-2 space-y-1.5 min-w-[210px]">
                        {m.poll.options.map((opt) => {
                          const voted = opt.votes.includes(user.profile.id);
                          const pct =
                            totalPollVotes > 0
                              ? Math.round((opt.votes.length / totalPollVotes) * 100)
                              : 0;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onVotePoll(m.id, opt.id)}
                              className={`relative w-full overflow-hidden rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                                voted
                                  ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                                  : "border-white/[0.1] bg-black/40 text-zinc-200 hover:border-white/[0.2]"
                              }`}
                            >
                              <span
                                className="absolute inset-y-0 left-0 bg-white/[0.08] transition-all"
                                style={{ width: `${pct}%` }}
                                aria-hidden="true"
                              />
                              <span className="relative flex items-center justify-between gap-2">
                                <span>{opt.label}</span>
                                <span className="font-mono text-[10px] text-zinc-300">
                                  {opt.votes.length}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {m.sharedCard && (
                      <div className="mt-2 rounded-xl border border-white/[0.1] bg-black/45 p-2.5 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                          {m.sharedCard.kind === "pr" ? (
                            <Trophy className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Dumbbell className="h-3 w-3 text-sky-400" aria-hidden="true" />
                          )}
                          {m.sharedCard.kind === "pr" ? "Shared PR" : "Shared Workout"}
                        </div>
                        <p className="text-xs font-semibold text-zinc-50">
                          {m.sharedCard.title}
                        </p>
                        <p className="font-mono text-[10.5px] text-zinc-400">
                          {m.sharedCard.subtitle}
                        </p>
                        {m.sharedCard.kind === "workout" && m.sharedCard.planDay && !isMe && (
                          <button
                            type="button"
                            onClick={() => {
                              onImportSharedWorkout(m.sharedCard!.planDay!);
                              setCopiedId(m.id);
                              window.setTimeout(() => setCopiedId(null), 1800);
                            }}
                            className="mt-1 inline-flex items-center gap-1 rounded-lg bg-sky-500/20 border border-sky-500/35 px-2.5 py-1 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/30"
                          >
                            <CalendarPlus className="h-3 w-3" aria-hidden="true" />
                            {copiedId === m.id ? "Saved to Train!" : "Copy Workout"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Emoji reaction bar */}
                  <div className="flex flex-wrap gap-1">
                    {REACTION_EMOJIS.map((emoji) => {
                      const users = m.reactions?.[emoji] ?? [];
                      const reacted = users.includes(user.profile.id);
                      if (!reacted && users.length === 0) {
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => onToggleReaction(m.id, emoji)}
                            className="rounded-full border border-transparent px-1.5 py-0.5 text-[11px] opacity-40 hover:opacity-100 hover:bg-white/[0.06]"
                            aria-label={`React with ${emoji}`}
                          >
                            {emoji}
                          </button>
                        );
                      }
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => onToggleReaction(m.id, emoji)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                            reacted
                              ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                              : "border-white/[0.1] bg-white/[0.04] text-zinc-300"
                          }`}
                        >
                          <span>{emoji}</span>
                          <span className="font-mono text-[10px]">{users.length}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="surface-elevated flex shrink-0 items-center gap-1.5 rounded-2xl p-1.5 pl-2 focus-within:border-emerald-500/45 focus-within:ring-1 focus-within:ring-emerald-500/20"
      >
        <input
          ref={photoRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoPick}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => photoRef.current?.click()}
          aria-label="Share a session check-in photo"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
        </button>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message the squad..."
          enterKeyHint="send"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[13px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Send message to squad"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950 transition-colors hover:bg-emerald-400 disabled:bg-white/[0.06] disabled:text-zinc-600"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

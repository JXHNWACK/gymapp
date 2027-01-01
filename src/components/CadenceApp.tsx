"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Dumbbell,
  Home,
  Search,
  Settings,
  Sparkles,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { getTargetsForDate, goalLabel, sumMacros, toIsoDate } from "@/lib/nutrition";
import {
  addCustomFoodToUser,
  createId,
  createInitialSeedState,
  createNewUserData,
  loadAppState,
  saveAppState,
} from "@/lib/storage";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  ActiveTab,
  AppState,
  BodyMeasurementEntry,
  CoachMessage,
  DailyCheckIn,
  ExerciseDefinition,
  FoodItem,
  GroupChatMessage,
  MealLogEntry,
  MealSlot,
  ProgressPhotoEntry,
  ProgressPhotoFeedback,
  SavedMealCombo,
  SavedRecipe,
  UserData,
  UserProfile,
  WorkoutPlanDay,
  WorkoutSessionLog,
} from "@/lib/types";
import { AuthGate } from "./AuthGate";
import { BodyProgressModal } from "./BodyProgressModal";
import { CoachView } from "./CoachView";
import { FoodSpotlightModal } from "./FoodSpotlightModal";
import { LiveWorkoutModal } from "./LiveWorkoutModal";
import { MorningBriefOverlay } from "./MorningBriefOverlay";
import { NutritionView } from "./NutritionView";
import { PendingApprovalGate } from "./PendingApprovalGate";
import { RecipeBuilderModal } from "./RecipeBuilderModal";
import { SettingsView } from "./SettingsView";
import { SquadView } from "./SquadView";
import { TodayView } from "./TodayView";
import { TrainView } from "./TrainView";
import { WeeklyCheckInModal } from "./WeeklyCheckInModal";
import { BrandMark } from "./ui";

const PRIMARY_NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "today", label: "Today", mobileLabel: "Today", icon: Home },
  { id: "nutrition", label: "Nutrition", mobileLabel: "Food", icon: UtensilsCrossed },
  { id: "train", label: "Train & Diary", mobileLabel: "Train", icon: Dumbbell },
  { id: "squad", label: "Squad", mobileLabel: "Squad", icon: Users },
  { id: "coach", label: "AI Coach", mobileLabel: "Coach", icon: Sparkles },
];

const DESKTOP_NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  ...PRIMARY_NAV_ITEMS,
  { id: "settings", label: "Settings", mobileLabel: "You", icon: Settings },
];

export function CadenceApp() {
  const [appState, setAppState] = useState<AppState>({
    activeUserId: null,
    users: {},
    inviteAllowlist: [],
  });
  const [tab, setTab] = useState<ActiveTab>("today");

  // Food Spotlight modal
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotlightMode, setSpotlightMode] = useState<
    "search" | "voice" | "barcode" | "photo" | "custom"
  >("search");
  const [spotlightSlot, setSpotlightSlot] = useState<MealSlot>("lunch");
  const [spotlightDate, setSpotlightDate] = useState<string>("");

  const [spotlightKey, setSpotlightKey] = useState(0);

  // Body progress & Recipe builder modals
  const [bodyProgressOpen, setBodyProgressOpen] = useState(false);
  const [bodyProgressTab, setBodyProgressTab] = useState<"measure" | "photos">("measure");
  const [bodyProgressKey, setBodyProgressKey] = useState(0);
  const [recipeBuilderOpen, setRecipeBuilderOpen] = useState(false);
  const [briefForcedOpen, setBriefForcedOpen] = useState(false);

  // Live Workout modal
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [workoutKey, setWorkoutKey] = useState(0);
  const [activePlanDay, setActivePlanDay] = useState<WorkoutPlanDay | undefined>(undefined);

  // Pending prompt forwarded from Today card to Coach
  const [pendingCoachPrompt, setPendingCoachPrompt] = useState<string | null>(null);

  // Weekly adaptive check-in modal
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInKey, setCheckInKey] = useState(0);

  const [ready, setReady] = useState(false);
  const loadedRef = useRef(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const loaded = loadAppState();
      setAppState((prev) =>
        prev.activeUserId ? { ...loaded, activeUserId: prev.activeUserId } : loaded
      );
      loadedRef.current = true;
      setReady(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready || !loadedRef.current) return;
    saveAppState(appState);
  }, [appState, ready]);

  // Listen to real Supabase session if configured
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const sb = getSupabaseClient();
    if (!sb) return;
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const uid = session.user.id;
        const email = session.user.email ?? "user@example.co.uk";
        const name =
          (session.user.user_metadata?.name as string | undefined) ||
          email.split("@")[0];
        setAppState((prev) => {
          if (prev.users[uid]) {
            return { ...prev, activeUserId: uid };
          }
          const created = createNewUserData({ id: uid, name, email });
          return {
            ...prev,
            activeUserId: uid,
            users: { ...prev.users, [uid]: created },
          };
        });
      }
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // Register service worker for offline shell & Web Push readiness
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  // Cmd/Ctrl+K shortcut for Food Spotlight
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!appState.activeUserId) return;
        e.preventDefault();
        setSpotlightMode("search");
        setSpotlightDate(toIsoDate());
        setSpotlightOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [appState.activeUserId]);

  const activeUser: UserData | null =
    appState.activeUserId && appState.users[appState.activeUserId]
      ? appState.users[appState.activeUserId]
      : null;

  function updateActiveUser(updater: (u: UserData) => UserData) {
    setAppState((prev) => {
      if (!prev.activeUserId || !prev.users[prev.activeUserId]) return prev;
      return {
        ...prev,
        users: {
          ...prev.users,
          [prev.activeUserId]: updater(prev.users[prev.activeUserId]),
        },
      };
    });
  }

  function switchTab(next: ActiveTab) {
    setTab(next);
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: "instant" });
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function openSpotlight(
    mode: "search" | "voice" | "barcode" | "photo" | "custom",
    slot?: MealSlot,
    dateStr?: string
  ) {
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const defaultSlot: MealSlot =
      slot ??
      (h < 11 || (h === 11 && m < 30)
        ? "breakfast"
        : h < 16
        ? "lunch"
        : h < 21
        ? "dinner"
        : "snack");
    setSpotlightMode(mode);
    setSpotlightSlot(defaultSlot);
    setSpotlightDate(dateStr ?? toIsoDate());
    setSpotlightKey((k) => k + 1);
    setSpotlightOpen(true);
  }

  function handleLogMeal(entry: MealLogEntry, saveFood?: FoodItem) {
    updateActiveUser((u) => {
      const withFood = saveFood ? addCustomFoodToUser(u, saveFood) : u;
      return {
        ...withFood,
        meals: [entry, ...withFood.meals],
      };
    });
  }

  function handleDeleteMeal(mealId: string) {
    updateActiveUser((u) => ({
      ...u,
      meals: u.meals.filter((m) => m.id !== mealId),
    }));
  }

  function handleUpdateMeal(meal: MealLogEntry) {
    updateActiveUser((u) => ({
      ...u,
      meals: u.meals.map((m) => (m.id === meal.id ? meal : m)),
    }));
  }

  function handleCopyMeals(entries: MealLogEntry[]) {
    updateActiveUser((u) => ({
      ...u,
      meals: [...entries, ...u.meals],
    }));
  }

  function handleSaveCombo(combo: SavedMealCombo) {
    updateActiveUser((u) => ({
      ...u,
      savedCombos: [combo, ...(u.savedCombos ?? [])],
    }));
  }

  function handleDeleteCombo(comboId: string) {
    updateActiveUser((u) => ({
      ...u,
      savedCombos: (u.savedCombos ?? []).filter((c) => c.id !== comboId),
    }));
  }

  function handleAddCustomExercise(ex: ExerciseDefinition) {
    updateActiveUser((u) => ({
      ...u,
      customExercises: [ex, ...(u.customExercises ?? [])],
    }));
  }

  function handleUpdateSession(updated: WorkoutSessionLog) {
    updateActiveUser((u) => ({
      ...u,
      sessions: u.sessions.map((s) => (s.id === updated.id ? updated : s)),
    }));
  }

  function handleToggleFavorite(foodId: string) {
    updateActiveUser((u) => {
      const exists = u.favoriteFoodIds.includes(foodId);
      return {
        ...u,
        favoriteFoodIds: exists
          ? u.favoriteFoodIds.filter((id) => id !== foodId)
          : [foodId, ...u.favoriteFoodIds],
      };
    });
  }

  function handleAddWater(ml: number, dateStr?: string) {
    const key = dateStr ?? toIsoDate();
    updateActiveUser((u) => ({
      ...u,
      waterByDate: {
        ...u.waterByDate,
        [key]: Math.max(0, (u.waterByDate[key] ?? 0) + ml),
      },
    }));
  }

  function handleResetWater(dateStr: string) {
    updateActiveUser((u) => ({
      ...u,
      waterByDate: {
        ...u.waterByDate,
        [dateStr]: 0,
      },
    }));
  }

  function handleLogBodyWeight(weightKg: number) {
    const today = toIsoDate();
    updateActiveUser((u) => {
      const filtered = u.weights.filter((w) => w.date !== today);
      return {
        ...u,
        profile: { ...u.profile, currentWeightKg: weightKg },
        weights: [...filtered, { id: createId("bw"), date: today, weightKg }],
      };
    });
  }

  function handleSaveCheckIn(checkIn: DailyCheckIn) {
    updateActiveUser((u) => ({
      ...u,
      checkInsByDate: {
        ...(u.checkInsByDate ?? {}),
        [checkIn.date]: checkIn,
      },
    }));
  }

  function handleAddMeasurement(entry: BodyMeasurementEntry) {
    updateActiveUser((u) => ({
      ...u,
      measurements: [entry, ...(u.measurements ?? [])],
    }));
  }

  function handleDeleteMeasurement(id: string) {
    updateActiveUser((u) => ({
      ...u,
      measurements: (u.measurements ?? []).filter((m) => m.id !== id),
    }));
  }

  function handleAddProgressPhoto(photo: ProgressPhotoEntry) {
    updateActiveUser((u) => ({
      ...u,
      progressPhotos: [photo, ...(u.progressPhotos ?? [])],
    }));
  }

  function handleUpdateProgressPhotoFeedback(
    photoId: string,
    feedback: ProgressPhotoFeedback
  ) {
    updateActiveUser((u) => ({
      ...u,
      progressPhotos: (u.progressPhotos ?? []).map((p) =>
        p.id === photoId ? { ...p, aiFeedback: feedback } : p
      ),
    }));
  }

  function handleDeleteProgressPhoto(id: string) {
    updateActiveUser((u) => ({
      ...u,
      progressPhotos: (u.progressPhotos ?? []).filter((p) => p.id !== id),
    }));
  }

  function handleSaveRecipe(recipe: SavedRecipe) {
    updateActiveUser((u) => ({
      ...u,
      savedRecipes: [recipe, ...(u.savedRecipes ?? [])],
    }));
  }

  function handleDeleteRecipe(id: string) {
    updateActiveUser((u) => ({
      ...u,
      savedRecipes: (u.savedRecipes ?? []).filter((r) => r.id !== id),
    }));
  }

  function handleSaveExerciseNote(exerciseId: string, note: string) {
    updateActiveUser((u) => ({
      ...u,
      exerciseNotes: {
        ...(u.exerciseNotes ?? {}),
        [exerciseId]: note,
      },
    }));
  }

  function handleVotePoll(msgId: string, optionId: string) {
    const uid = appState.activeUserId;
    if (!uid) return;
    setAppState((prev) => ({
      ...prev,
      groupChat: (prev.groupChat ?? []).map((m) => {
        if (m.id !== msgId || !m.poll) return m;
        return {
          ...m,
          poll: {
            ...m.poll,
            options: m.poll.options.map((opt) => {
              const withoutMe = opt.votes.filter((id) => id !== uid);
              if (opt.id !== optionId) return { ...opt, votes: withoutMe };
              return {
                ...opt,
                votes: opt.votes.includes(uid) ? withoutMe : [...withoutMe, uid],
              };
            }),
          },
        };
      }),
    }));
  }

  function handleMarkSquadRead() {
    const latestMsgAt = (appState.groupChat ?? []).reduce(
      (max, m) => (m.createdAt > max ? m.createdAt : max),
      ""
    );
    if (!latestMsgAt) return;
    updateActiveUser((u) => {
      if (u.lastReadSquadAt && u.lastReadSquadAt >= latestMsgAt) {
        return u;
      }
      return { ...u, lastReadSquadAt: latestMsgAt };
    });
  }

  function handleFinishSession(session: WorkoutSessionLog) {
    updateActiveUser((u) => ({
      ...u,
      sessions: [session, ...u.sessions],
    }));
    setTab("train");
  }

  function handleDeleteSession(sessionId: string) {
    updateActiveUser((u) => ({
      ...u,
      sessions: u.sessions.filter((s) => s.id !== sessionId),
    }));
  }

  function handleUpdatePlan(plan: WorkoutPlanDay[]) {
    updateActiveUser((u) => ({ ...u, plan }));
  }

  function handleAppendCoachMessages(msgs: CoachMessage[]) {
    updateActiveUser((u) => ({
      ...u,
      coachMessages: [...u.coachMessages, ...msgs],
    }));
  }

  function handleUpdateProfile(patch: Partial<UserProfile>) {
    updateActiveUser((u) => ({
      ...u,
      profile: { ...u.profile, ...patch },
    }));
  }

  function handleSetUserApproval(userId: string, status: "approved" | "denied") {
    setAppState((prev) => {
      const target = prev.users[userId];
      if (!target) return prev;
      return {
        ...prev,
        users: {
          ...prev.users,
          [userId]: {
            ...target,
            profile: { ...target.profile, approvalStatus: status },
          },
        },
      };
    });
  }

  function handleSendGroupMessage(msg: GroupChatMessage) {
    setAppState((prev) => ({
      ...prev,
      groupChat: [...(prev.groupChat ?? []), msg],
    }));
  }

  function handleToggleGroupReaction(msgId: string, emoji: string) {
    const uid = appState.activeUserId;
    if (!uid) return;
    setAppState((prev) => ({
      ...prev,
      groupChat: (prev.groupChat ?? []).map((m) => {
        if (m.id !== msgId) return m;
        const current = m.reactions?.[emoji] ?? [];
        const hasReacted = current.includes(uid);
        const nextList = hasReacted
          ? current.filter((id) => id !== uid)
          : [...current, uid];
        return {
          ...m,
          reactions: {
            ...(m.reactions ?? {}),
            [emoji]: nextList,
          },
        };
      }),
    }));
  }

  function handleImportSharedWorkout(sharedDay: WorkoutPlanDay) {
    const todayIdx = (new Date().getDay() + 6) % 7; // 0 = Mon ... 6 = Sun
    updateActiveUser((u) => {
      const emptySlotIdx = u.plan.findIndex((d) => d.isRest || d.exercises.length === 0);
      const targetIdx = emptySlotIdx >= 0 ? emptySlotIdx : todayIdx;
      const clonedExercises = sharedDay.exercises.map((ex) => ({
        ...ex,
        id: createId("px"),
      }));
      const nextPlan = u.plan.map((d, idx) =>
        idx === targetIdx
          ? {
              ...d,
              label: sharedDay.label,
              focus: sharedDay.focus,
              isRest: false,
              estimatedMin: sharedDay.estimatedMin,
              exercises: clonedExercises,
            }
          : d
      );
      return { ...u, plan: nextPlan };
    });
    switchTab("train");
  }

  async function handleSignOut() {
    if (isSupabaseConfigured) {
      await getSupabaseClient()?.auth.signOut();
    }
    setAppState((prev) => ({ ...prev, activeUserId: null }));
    setTab("today");
  }

  function handleResetDemoData() {
    const fresh = createInitialSeedState();
    setAppState({ ...fresh, activeUserId: "usr_wade" });
  }

  if (!ready) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-canvas">
        <div className="flex items-center gap-3 text-sm text-zinc-400">
          <BrandMark size={28} />
          <span className="font-mono text-xs tracking-wider uppercase">{BRAND.name}</span>
        </div>
      </div>
    );
  }

  if (!activeUser) {
    return (
      <AuthGate
        appState={appState}
        onSelectLocalUser={(uid) =>
          setAppState((prev) => ({ ...prev, activeUserId: uid }))
        }
        onCreateLocalUser={(payload) => {
          const data = createNewUserData(payload);
          setAppState((prev) => ({
            ...prev,
            activeUserId: data.profile.id,
            users: { ...prev.users, [data.profile.id]: data },
          }));
        }}
        onSupabaseSignIn={({ id, email, name, onboardingPayload }) => {
          setAppState((prev) => {
            if (prev.users[id]) return { ...prev, activeUserId: id };
            const data = createNewUserData({
              ...(onboardingPayload ?? {}),
              id,
              email,
              name,
            });
            return {
              ...prev,
              activeUserId: id,
              users: { ...prev.users, [id]: data },
            };
          });
        }}
      />
    );
  }

  const isApproved = (activeUser.profile.approvalStatus ?? "approved") === "approved";
  if (!isApproved) {
    return (
      <PendingApprovalGate
        profile={activeUser.profile}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  const isAdmin = Boolean(activeUser.profile.isAdmin || activeUser.profile.id === "usr_wade");
  const pendingCount = isAdmin
    ? Object.values(appState.users).filter((u) => u.profile.approvalStatus === "pending").length
    : 0;
  const unreadSquadCount =
    tab === "squad"
      ? 0
      : (appState.groupChat ?? []).filter(
          (m) =>
            m.userId !== activeUser.profile.id &&
            (!activeUser.lastReadSquadAt || m.createdAt > activeUser.lastReadSquadAt)
        ).length;

  const todayIso = toIsoDate();
  const showMorningBrief =
    briefForcedOpen || activeUser.lastWelcomeDate !== todayIso;

  function dismissMorningBrief() {
    setBriefForcedOpen(false);
    updateActiveUser((u) => ({ ...u, lastWelcomeDate: todayIso }));
  }

  return (
    <div className="h-[100dvh] overflow-hidden flex flex-col lg:h-auto lg:min-h-[100dvh] lg:overflow-visible lg:flex-row">
      {showMorningBrief && (
        <MorningBriefOverlay
          key={`${activeUser.profile.id}-${todayIso}`}
          user={activeUser}
          onDismiss={dismissMorningBrief}
          onSaveCheckIn={handleSaveCheckIn}
          onLogFood={() => openSpotlight("search")}
          onStartWorkout={(pd) => {
            if (pd) {
              setActivePlanDay(pd);
              setWorkoutKey((k) => k + 1);
              setWorkoutOpen(true);
            } else {
              switchTab("train");
            }
          }}
        />
      )}
      {/* Desktop Linear-style Left Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-white/[0.07] bg-[#0a0b0e]/95 px-4 py-5 sticky top-0 h-[100dvh]">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2.5">
              <BrandMark size={26} />
              <span className="text-base font-semibold tracking-tight text-zinc-100 lowercase">
                {BRAND.name}
              </span>
            </div>
            <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
              UK
            </span>
          </div>

          <button
            type="button"
            onClick={() => openSpotlight("search")}
            className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-zinc-400 transition-colors hover:border-white/[0.15] hover:text-zinc-200"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              Log food...
            </span>
            <kbd className="rounded border border-white/[0.1] bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
              ⌘K
            </kbd>
          </button>

          <nav aria-label="Primary navigation" className="space-y-1">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-white/[0.08] text-zinc-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                  }`}
                >
                  {active && (
                    <span
                      className="absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-full bg-emerald-400"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`h-4 w-4 ${active ? "text-emerald-400" : "text-zinc-500"}`}
                    aria-hidden="true"
                  />
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.id === "squad" && unreadSquadCount > 0 && (
                    <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-950">
                      {unreadSquadCount}
                    </span>
                  )}
                  {item.id === "coach" && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-emerald-400/90"
                      aria-hidden="true"
                    />
                  )}
                  {item.id === "settings" && pendingCount > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => switchTab("settings")}
          className="relative flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5 text-left transition-colors hover:border-white/[0.14]"
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold text-zinc-950"
            style={{ backgroundColor: activeUser.profile.accentHex }}
          >
            {activeUser.profile.avatarInitials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-zinc-100 truncate">
              {activeUser.profile.name}
            </p>
            <p className="text-[10px] text-zinc-500 truncate">
              {goalLabel(activeUser.profile.goal)} · {activeUser.profile.currentWeightKg} kg
            </p>
          </div>
          {pendingCount > 0 && (
            <span
              className="rounded-full bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-950"
              aria-label={`${pendingCount} pending approvals`}
            >
              {pendingCount}
            </span>
          )}
        </button>
      </aside>

      {/* Mobile Compact Header */}
      <header
        className="shrink-0 z-20 flex items-center justify-between border-b border-white/[0.07] bg-[#09090b]/95 px-4 py-3 backdrop-blur-xl lg:hidden"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
      >
        <div className="flex items-center gap-2">
          <BrandMark size={24} />
          <span className="text-base font-semibold tracking-tight text-zinc-100 lowercase">
            {BRAND.name}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openSpotlight("search")}
            aria-label="Search & log food"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-zinc-200"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => switchTab("settings")}
            aria-label={pendingCount > 0 ? `Account & settings (${pendingCount} pending)` : "Account & settings"}
            className="relative flex h-8 w-8 items-center justify-center rounded-full font-mono text-xs font-bold text-zinc-950"
            style={{ backgroundColor: activeUser.profile.accentHex }}
          >
            {activeUser.profile.avatarInitials}
            {pendingCount > 0 && (
              <span
                className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[#09090b] bg-amber-400"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </header>

      {/* Main Content — dedicated mobile scroll container keeps bottom nav locked */}
      <main
        ref={mainRef}
        className={`mx-auto w-full max-w-5xl flex-1 min-h-0 px-4 pt-4 sm:px-6 lg:px-8 lg:py-6 overflow-y-auto overscroll-y-contain lg:overflow-visible ${
          tab === "coach" || tab === "squad"
            ? "pb-3 lg:pb-6 flex flex-col"
            : "pb-8 lg:pb-12"
        }`}
      >
        {tab === "today" && (
          <TodayView
            key={`${activeUser.profile.id}-${showMorningBrief ? "brief" : "day"}`}
            user={activeUser}
            onOpenSpotlight={openSpotlight}
            onStartWorkout={(pd) => {
              setActivePlanDay(pd);
              setWorkoutKey((k) => k + 1);
              setWorkoutOpen(true);
            }}
            onQuickLogFood={(entry) => handleLogMeal(entry)}
            onAddWater={handleAddWater}
            onLogBodyWeight={handleLogBodyWeight}
            onSaveCheckIn={handleSaveCheckIn}
            onOpenBodyProgress={() => {
              setBodyProgressTab("measure");
              setBodyProgressKey((k) => k + 1);
              setBodyProgressOpen(true);
            }}
            onOpenMorningBrief={() => setBriefForcedOpen(true)}
            onNavigate={switchTab}
            onQuickAskCoach={(prompt) => {
              setPendingCoachPrompt(prompt);
              switchTab("coach");
            }}
            onOpenCheckIn={() => {
              setCheckInKey((k) => k + 1);
              setCheckInOpen(true);
            }}
          />
        )}

        {tab === "nutrition" && (
          <NutritionView
            user={activeUser}
            onOpenSpotlight={openSpotlight}
            onQuickLogFood={(entry) => handleLogMeal(entry)}
            onUpdateMeal={handleUpdateMeal}
            onDeleteMeal={handleDeleteMeal}
            onSaveCombo={handleSaveCombo}
            onDeleteCombo={handleDeleteCombo}
            onOpenRecipeBuilder={() => setRecipeBuilderOpen(true)}
            onDeleteRecipe={handleDeleteRecipe}
            onToggleFavorite={handleToggleFavorite}
            onCopyMeals={handleCopyMeals}
            onChangeWater={(d, ml) => handleAddWater(ml, d)}
            onResetWater={handleResetWater}
          />
        )}

        {tab === "train" && (
          <TrainView
            user={activeUser}
            onUpdatePlan={handleUpdatePlan}
            onStartWorkout={(pd) => {
              setActivePlanDay(pd);
              setWorkoutKey((k) => k + 1);
              setWorkoutOpen(true);
            }}
            onUpdateSession={handleUpdateSession}
            onDeleteSession={handleDeleteSession}
            onAddCustomExercise={handleAddCustomExercise}
            onOpenProgressPhotos={() => {
              setBodyProgressTab("photos");
              setBodyProgressKey((k) => k + 1);
              setBodyProgressOpen(true);
            }}
          />
        )}

        {tab === "squad" && (
          <SquadView
            user={activeUser}
            allUsers={Object.values(appState.users)}
            messages={appState.groupChat ?? []}
            onSendMessage={handleSendGroupMessage}
            onToggleReaction={handleToggleGroupReaction}
            onVotePoll={handleVotePoll}
            onImportSharedWorkout={handleImportSharedWorkout}
            onMarkRead={handleMarkSquadRead}
          />
        )}

        {tab === "coach" && (
          <CoachView
            user={activeUser}
            pendingPrompt={pendingCoachPrompt}
            onClearPendingPrompt={() => setPendingCoachPrompt(null)}
            onAppendMessages={handleAppendCoachMessages}
            onOpenFoodLog={() => openSpotlight("search")}
            onOpenTrain={() => switchTab("train")}
            onQuickLogSuggestedMeal={(entry, messageId, mealId) => {
              handleLogMeal(entry);
              updateActiveUser((u) => ({
                ...u,
                coachMessages: u.coachMessages.map((msg) =>
                  msg.id !== messageId
                    ? msg
                    : {
                        ...msg,
                        suggestedMeals: msg.suggestedMeals?.map((sm) =>
                          sm.id === mealId ? { ...sm, logged: true } : sm
                        ),
                      }
                ),
              }));
            }}
            onClearChat={() =>
              updateActiveUser((u) => ({
                ...u,
                coachMessages: [
                  {
                    id: createId("cm"),
                    role: "assistant",
                    content: `Fresh chat ready, **${u.profile.name}**. Ask what to eat, plan a restaurant order, or review your gym lifts.`,
                    createdAt: new Date().toISOString(),
                    source: "gemini",
                  },
                ],
              }))
            }
          />
        )}

        {tab === "settings" && (
          <SettingsView
            key={`${activeUser.profile.id}-${activeUser.profile.unit}`}
            user={activeUser}
            allUsers={Object.values(appState.users)}
            onUpdateProfile={handleUpdateProfile}
            onSetUserApproval={handleSetUserApproval}
            onOpenBodyProgress={() => {
              setBodyProgressTab("photos");
              setBodyProgressKey((k) => k + 1);
              setBodyProgressOpen(true);
            }}
            onSwitchUser={(uid) => {
              setAppState((prev) => ({ ...prev, activeUserId: uid }));
              setTab("today");
            }}
            onSignOut={() => void handleSignOut()}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </main>

      {/* Mobile Frosted Bottom Navigation — flex-pinned so it NEVER jumps up on iOS */}
      <nav
        aria-label="Mobile navigation"
        className="shrink-0 z-20 border-t border-white/[0.08] bg-[#0a0b0e]/95 backdrop-blur-2xl lg:hidden"
        style={{
          paddingBottom: "max(0.5rem, env(safe-area-inset-bottom, 0px))",
          paddingLeft: "max(0.5rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(0.5rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="grid grid-cols-5 items-center gap-1 pt-1.5">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 transition-colors ${
                  active ? "text-emerald-400" : "text-zinc-500"
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 h-[2px] w-5 rounded-full bg-emerald-400"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                {item.id === "squad" && unreadSquadCount > 0 && (
                  <span
                    className="absolute right-3 top-1 h-2 w-2 rounded-full bg-emerald-400"
                    aria-label={`${unreadSquadCount} unread messages`}
                  />
                )}
                <span className="text-[10px] font-medium leading-none">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {(() => {
        const refDate = spotlightDate || toIsoDate();
        const { targets: dayTargets } = getTargetsForDate(
          activeUser.profile,
          activeUser.plan,
          refDate
        );
        const dayConsumed = sumMacros(
          activeUser.meals.filter((m) => m.date === refDate)
        );
        return (
          <FoodSpotlightModal
            key={spotlightKey}
            open={spotlightOpen}
            onClose={() => setSpotlightOpen(false)}
            initialMode={spotlightMode}
            defaultSlot={spotlightSlot}
            dateStr={spotlightDate}
            customFoods={activeUser.customFoods}
            favoriteFoodIds={activeUser.favoriteFoodIds}
            dailyTargets={dayTargets}
            remainingKcal={dayTargets.kcal - dayConsumed.kcal}
            remainingProtein={dayTargets.protein - dayConsumed.protein}
            dailyCaffeineMg={dayConsumed.caffeineMg ?? 0}
            onToggleFavorite={handleToggleFavorite}
            onLogMeal={handleLogMeal}
          />
        );
      })()}

      <LiveWorkoutModal
        key={workoutKey}
        open={workoutOpen}
        onClose={() => setWorkoutOpen(false)}
        planDay={activePlanDay}
        sessions={activeUser.sessions}
        customExercises={activeUser.customExercises}
        exerciseNotes={activeUser.exerciseNotes}
        onSaveExerciseNote={handleSaveExerciseNote}
        unit={activeUser.profile.unit}
        onFinishSession={handleFinishSession}
      />

      <BodyProgressModal
        key={bodyProgressKey}
        open={bodyProgressOpen}
        onClose={() => setBodyProgressOpen(false)}
        user={activeUser}
        initialTab={bodyProgressTab}
        onAddMeasurement={handleAddMeasurement}
        onDeleteMeasurement={handleDeleteMeasurement}
        onAddPhoto={handleAddProgressPhoto}
        onUpdatePhotoFeedback={handleUpdateProgressPhotoFeedback}
        onDeletePhoto={handleDeleteProgressPhoto}
      />

      <RecipeBuilderModal
        open={recipeBuilderOpen}
        onClose={() => setRecipeBuilderOpen(false)}
        customFoods={activeUser.customFoods}
        onSaveRecipe={handleSaveRecipe}
      />

      <WeeklyCheckInModal
        key={checkInKey}
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        user={activeUser}
        onApplyTargets={(targets) => handleUpdateProfile({ manualTargets: targets })}
      />
    </div>
  );
}

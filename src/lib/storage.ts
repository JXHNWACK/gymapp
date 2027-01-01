import { BRAND } from "./brand";
import { createEmptyPlan } from "./exercises";
import { addDays, toIsoDate } from "./nutrition";
import {
  AppState,
  BodyWeightEntry,
  FoodItem,
  GroupChatMessage,
  MealLogEntry,
  UserData,
  UserProfile,
  WorkoutSessionLog,
} from "./types";

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
}

export function createId(prefix = "id"): string {
  return uid(prefix);
}

function buildSeedSessions(scale = 1): WorkoutSessionLog[] {
  const today = toIsoDate();
  const s = (v: number) => Math.round((v * scale) / 2.5) * 2.5;

  const makeSession = (
    daysAgo: number,
    title: string,
    durationMin: number,
    exercises: WorkoutSessionLog["exercises"],
    prCount: number
  ): WorkoutSessionLog => {
    const date = addDays(today, -daysAgo);
    const totalVolumeKg = Math.round(
      exercises.reduce(
        (sum, ex) =>
          sum +
          ex.sets
            .filter((st) => st.completed && st.type !== "warmup")
            .reduce((t, st) => t + st.weightKg * st.reps, 0),
        0
      )
    );
    return {
      id: `sess_${daysAgo}_${title.replace(/\s+/g, "").toLowerCase()}`,
      date,
      title,
      startedAt: `${date}T17:30:00.000Z`,
      finishedAt: `${date}T18:${String(Math.min(59, 30 + (durationMin % 30))).padStart(2, "0")}:00.000Z`,
      durationMin,
      exercises,
      totalVolumeKg,
      prCount,
    };
  };

  return [
    makeSession(
      21,
      "Push A",
      54,
      [
        {
          id: "l1",
          exerciseId: "ex-bench-barbell",
          name: "Barbell Bench Press",
          muscle: "Chest",
          sets: [
            { id: "s1", setNumber: 1, weightKg: s(75), reps: 7, rir: 2, type: "working", completed: true },
            { id: "s2", setNumber: 2, weightKg: s(75), reps: 6, rir: 2, type: "working", completed: true },
            { id: "s3", setNumber: 3, weightKg: s(75), reps: 6, rir: 1, type: "working", completed: true },
          ],
        },
        {
          id: "l2",
          exerciseId: "ex-incline-db-press",
          name: "Incline Dumbbell Press",
          muscle: "Chest",
          sets: [
            { id: "s4", setNumber: 1, weightKg: s(25), reps: 10, rir: 2, type: "working", completed: true },
            { id: "s5", setNumber: 2, weightKg: s(25), reps: 9, rir: 1, type: "working", completed: true },
          ],
        },
      ],
      0
    ),
    makeSession(
      14,
      "Push A",
      56,
      [
        {
          id: "l3",
          exerciseId: "ex-bench-barbell",
          name: "Barbell Bench Press",
          muscle: "Chest",
          sets: [
            { id: "s6", setNumber: 1, weightKg: s(77.5), reps: 7, rir: 2, type: "working", completed: true },
            { id: "s7", setNumber: 2, weightKg: s(77.5), reps: 7, rir: 1, type: "working", completed: true },
            { id: "s8", setNumber: 3, weightKg: s(77.5), reps: 6, rir: 1, type: "working", completed: true },
          ],
        },
        {
          id: "l4",
          exerciseId: "ex-incline-db-press",
          name: "Incline Dumbbell Press",
          muscle: "Chest",
          sets: [
            { id: "s9", setNumber: 1, weightKg: s(27.5), reps: 9, rir: 2, type: "working", completed: true },
            { id: "s10", setNumber: 2, weightKg: s(27.5), reps: 8, rir: 1, type: "working", completed: true },
          ],
        },
      ],
      1
    ),
    makeSession(
      12,
      "Legs A",
      61,
      [
        {
          id: "l5",
          exerciseId: "ex-back-squat",
          name: "Barbell Back Squat",
          muscle: "Quads",
          sets: [
            { id: "s11", setNumber: 1, weightKg: s(97.5), reps: 6, rir: 2, type: "working", completed: true },
            { id: "s12", setNumber: 2, weightKg: s(97.5), reps: 6, rir: 1, type: "working", completed: true },
            { id: "s13", setNumber: 3, weightKg: s(97.5), reps: 5, rir: 1, type: "working", completed: true },
          ],
        },
        {
          id: "l6",
          exerciseId: "ex-rdl",
          name: "Romanian Deadlift (Barbell)",
          muscle: "Hamstrings",
          sets: [
            { id: "s14", setNumber: 1, weightKg: s(95), reps: 9, rir: 2, type: "working", completed: true },
            { id: "s15", setNumber: 2, weightKg: s(95), reps: 8, rir: 1, type: "working", completed: true },
          ],
        },
      ],
      0
    ),
    makeSession(
      7,
      "Push A",
      55,
      [
        {
          id: "l7",
          exerciseId: "ex-bench-barbell",
          name: "Barbell Bench Press",
          muscle: "Chest",
          sets: [
            { id: "s16", setNumber: 1, weightKg: s(80), reps: 8, rir: 1, type: "working", completed: true },
            { id: "s17", setNumber: 2, weightKg: s(80), reps: 7, rir: 1, type: "working", completed: true },
            { id: "s18", setNumber: 3, weightKg: s(80), reps: 7, rir: 1, type: "working", completed: true },
          ],
        },
        {
          id: "l8",
          exerciseId: "ex-incline-db-press",
          name: "Incline Dumbbell Press",
          muscle: "Chest",
          sets: [
            { id: "s19", setNumber: 1, weightKg: s(27.5), reps: 10, rir: 1, type: "working", completed: true },
            { id: "s20", setNumber: 2, weightKg: s(27.5), reps: 10, rir: 1, type: "working", completed: true },
            { id: "s21", setNumber: 3, weightKg: s(27.5), reps: 9, rir: 0, type: "working", completed: true },
          ],
        },
        {
          id: "l9",
          exerciseId: "ex-lateral-raise-cable",
          name: "Cable Lateral Raise",
          muscle: "Shoulders",
          sets: [
            { id: "s22", setNumber: 1, weightKg: s(10), reps: 14, rir: 1, type: "working", completed: true },
            { id: "s23", setNumber: 2, weightKg: s(10), reps: 13, rir: 1, type: "working", completed: true },
          ],
        },
      ],
      1
    ),
    makeSession(
      5,
      "Pull A",
      52,
      [
        {
          id: "l10",
          exerciseId: "ex-lat-pulldown",
          name: "Lat Pulldown (Wide Neutral)",
          muscle: "Back",
          sets: [
            { id: "s24", setNumber: 1, weightKg: s(67.5), reps: 10, rir: 1, type: "working", completed: true },
            { id: "s25", setNumber: 2, weightKg: s(67.5), reps: 9, rir: 1, type: "working", completed: true },
            { id: "s26", setNumber: 3, weightKg: s(67.5), reps: 9, rir: 1, type: "working", completed: true },
          ],
        },
        {
          id: "l11",
          exerciseId: "ex-chest-supported-row",
          name: "Chest-Supported Machine Row",
          muscle: "Back",
          sets: [
            { id: "s27", setNumber: 1, weightKg: s(70), reps: 10, rir: 1, type: "working", completed: true },
            { id: "s28", setNumber: 2, weightKg: s(70), reps: 10, rir: 1, type: "working", completed: true },
          ],
        },
      ],
      1
    ),
    makeSession(
      3,
      "Legs A",
      59,
      [
        {
          id: "l12",
          exerciseId: "ex-back-squat",
          name: "Barbell Back Squat",
          muscle: "Quads",
          sets: [
            { id: "s29", setNumber: 1, weightKg: s(102.5), reps: 7, rir: 1, type: "working", completed: true },
            { id: "s30", setNumber: 2, weightKg: s(102.5), reps: 6, rir: 1, type: "working", completed: true },
            { id: "s31", setNumber: 3, weightKg: s(102.5), reps: 6, rir: 1, type: "working", completed: true },
          ],
        },
        {
          id: "l13",
          exerciseId: "ex-rdl",
          name: "Romanian Deadlift (Barbell)",
          muscle: "Hamstrings",
          sets: [
            { id: "s32", setNumber: 1, weightKg: s(100), reps: 10, rir: 1, type: "working", completed: true },
            { id: "s33", setNumber: 2, weightKg: s(100), reps: 9, rir: 1, type: "working", completed: true },
            { id: "s34", setNumber: 3, weightKg: s(100), reps: 8, rir: 1, type: "working", completed: true },
          ],
        },
      ],
      2
    ),
    makeSession(
      1,
      "Push A",
      58,
      [
        {
          id: "l14",
          exerciseId: "ex-bench-barbell",
          name: "Barbell Bench Press",
          muscle: "Chest",
          sets: [
            { id: "s35", setNumber: 1, weightKg: s(82.5), reps: 7, rir: 1, type: "working", completed: true },
            { id: "s36", setNumber: 2, weightKg: s(82.5), reps: 7, rir: 1, type: "working", completed: true },
            { id: "s37", setNumber: 3, weightKg: s(82.5), reps: 6, rir: 0, type: "working", completed: true },
          ],
        },
        {
          id: "l15",
          exerciseId: "ex-incline-db-press",
          name: "Incline Dumbbell Press",
          muscle: "Chest",
          sets: [
            { id: "s38", setNumber: 1, weightKg: s(30), reps: 8, rir: 2, type: "working", completed: true },
            { id: "s39", setNumber: 2, weightKg: s(30), reps: 8, rir: 1, type: "working", completed: true },
            { id: "s40", setNumber: 3, weightKg: s(30), reps: 7, rir: 1, type: "working", completed: true },
          ],
        },
        {
          id: "l16",
          exerciseId: "ex-tricep-pushdown",
          name: "Cable Rope Tricep Pushdown",
          muscle: "Triceps",
          sets: [
            { id: "s41", setNumber: 1, weightKg: s(27.5), reps: 13, rir: 1, type: "working", completed: true },
            { id: "s42", setNumber: 2, weightKg: s(27.5), reps: 12, rir: 0, type: "working", completed: true },
          ],
        },
      ],
      1
    ),
  ];
}

function buildSeedWeights(startKg: number, deltaPerWeek: number): BodyWeightEntry[] {
  const today = toIsoDate();
  const noise = [0.2, -0.1, 0.3, -0.2, 0.0, -0.15, 0.1, -0.2, 0.05, -0.1, 0.15, 0.0];
  return noise.map((n, i) => {
    const daysAgo = (noise.length - 1 - i) * 2;
    const progress = (i / (noise.length - 1)) * ((daysAgo === 0 ? 3.2 : 3.2) * deltaPerWeek);
    return {
      id: `bw_${daysAgo}`,
      date: addDays(today, -daysAgo),
      weightKg: Math.round((startKg + progress + n) * 10) / 10,
    };
  });
}

function buildSeedMeals(today: string): MealLogEntry[] {
  return [
    {
      id: "m_seed_1",
      date: today,
      slot: "breakfast",
      name: "Total 0% Fat Greek Yogurt",
      brand: "Fage",
      source: "uk_reference",
      servings: 1,
      servingLabel: "170g pot / serving",
      macros: { kcal: 92, protein: 18, carbs: 5, fat: 0 },
      loggedAt: `${today}T07:50:00.000Z`,
    },
    {
      id: "m_seed_2",
      date: today,
      slot: "breakfast",
      name: "Rolled Porridge Oats",
      brand: "Quaker",
      source: "uk_reference",
      servings: 1,
      servingLabel: "50g dry oats",
      macros: { kcal: 187, protein: 6, carbs: 30, fat: 4 },
      loggedAt: `${today}T07:51:00.000Z`,
    },
    {
      id: "m_seed_3",
      date: today,
      slot: "breakfast",
      name: "Impact Whey Protein",
      brand: "Myprotein",
      source: "uk_reference",
      servings: 1,
      servingLabel: "1 scoop (30g)",
      macros: { kcal: 114, protein: 23, carbs: 2, fat: 2 },
      loggedAt: `${today}T07:52:00.000Z`,
    },
    {
      id: "m_seed_4",
      date: today,
      slot: "lunch",
      name: "Chicken Butterfly (Medium)",
      brand: "Nando's UK",
      source: "uk_reference",
      servings: 1,
      servingLabel: "1 butterfly breast",
      macros: { kcal: 332, protein: 63, carbs: 1, fat: 8 },
      loggedAt: `${today}T12:45:00.000Z`,
    },
    {
      id: "m_seed_5",
      date: today,
      slot: "lunch",
      name: "Spicy Rice (Regular)",
      brand: "Nando's UK",
      source: "uk_reference",
      servings: 1,
      servingLabel: "1 regular side",
      macros: { kcal: 233, protein: 5, carbs: 46, fat: 3 },
      loggedAt: `${today}T12:45:00.000Z`,
    },
    {
      id: "m_seed_6",
      date: today,
      slot: "snack",
      name: "Flat White (Semi-Skimmed)",
      brand: "Costa Coffee",
      source: "uk_reference",
      servings: 1,
      servingLabel: "1 cup",
      macros: { kcal: 99, protein: 7, carbs: 10, fat: 3 },
      loggedAt: `${today}T15:15:00.000Z`,
    },
    // Yesterday's meals for day switcher depth
    {
      id: "m_seed_y1",
      date: addDays(today, -1),
      slot: "breakfast",
      name: "Protein Bagel",
      brand: "Warburtons",
      source: "uk_reference",
      servings: 1,
      servingLabel: "1 bagel (90g)",
      macros: { kcal: 237, protein: 12, carbs: 40, fat: 2 },
      loggedAt: `${addDays(today, -1)}T08:10:00.000Z`,
    },
    {
      id: "m_seed_y2",
      date: addDays(today, -1),
      slot: "breakfast",
      name: "Free-Range Eggs (Large)",
      brand: "UK Staple",
      source: "uk_reference",
      servings: 1,
      servingLabel: "3 large eggs",
      macros: { kcal: 234, protein: 21, carbs: 1, fat: 16 },
      loggedAt: `${addDays(today, -1)}T08:11:00.000Z`,
    },
    {
      id: "m_seed_y3",
      date: addDays(today, -1),
      slot: "lunch",
      name: "High Protein Chicken Arrabbiata",
      brand: "M&S Food",
      source: "uk_reference",
      servings: 1,
      servingLabel: "1 ready meal (400g)",
      macros: { kcal: 425, protein: 40, carbs: 49, fat: 6 },
      loggedAt: `${addDays(today, -1)}T13:05:00.000Z`,
    },
    {
      id: "m_seed_y4",
      date: addDays(today, -1),
      slot: "dinner",
      name: "Chicken Ramen",
      brand: "Wagamama",
      source: "uk_reference",
      servings: 1,
      servingLabel: "1 bowl",
      macros: { kcal: 615, protein: 43, carbs: 74, fat: 15 },
      loggedAt: `${addDays(today, -1)}T19:30:00.000Z`,
    },
  ];
}

export function createInitialSeedState(): AppState {
  const today = toIsoDate();

  const wadeProfile: UserProfile = {
    id: "usr_wade",
    name: "Wade",
    email: "wade@example.co.uk",
    avatarInitials: "W",
    accentHex: "#10b981",
    isDemo: true,
    goal: "cut",
    sex: "male",
    age: 27,
    heightCm: 180,
    currentWeightKg: 82.4,
    targetWeightKg: 78.0,
    activity: "moderate",
    unit: "kg",
    trainingDayCarbShiftG: 25,
    manualTargets: null,
    preferredChains: ["Nando's UK", "M&S Food", "Tesco", "Pret A Manger"],
    dailyWaterGoalMl: 2800,
    inviteCode: "CADENCE-UK-2026",
    approvalStatus: "approved",
    isAdmin: true,
    leaderboardOptIn: true,
    notifPrefs: { squadAlerts: true, approvalAlerts: true, eveningNudge: false },
  };

  const samProfile: UserProfile = {
    id: "usr_sam",
    name: "Sam",
    email: "sam@example.co.uk",
    avatarInitials: "S",
    accentHex: "#38bdf8",
    isDemo: true,
    goal: "lean_bulk",
    sex: "male",
    age: 26,
    heightCm: 176,
    currentWeightKg: 71.2,
    targetWeightKg: 75.0,
    activity: "active",
    unit: "kg",
    trainingDayCarbShiftG: 35,
    manualTargets: null,
    preferredChains: ["Wagamama", "Aldi Brooklea", "Subway UK", "McDonald's UK"],
    dailyWaterGoalMl: 3000,
    inviteCode: "CADENCE-UK-2026",
    approvalStatus: "approved",
    isAdmin: false,
    leaderboardOptIn: true,
    notifPrefs: { squadAlerts: true, approvalAlerts: false, eveningNudge: false },
  };

  const wadeData: UserData = {
    profile: wadeProfile,
    meals: buildSeedMeals(today),
    waterByDate: { [today]: 1500, [addDays(today, -1)]: 2400 },
    weights: buildSeedWeights(83.9, -0.45),
    plan: createEmptyPlan(),
    sessions: buildSeedSessions(1),
    customFoods: [],
    favoriteFoodIds: [],
    coachMessages: [
      {
        id: "cm_welcome",
        role: "assistant",
        content:
          "Morning Wade — your **Bench Press** hit a new estimated 1RM this week (**82.5 kg × 7**). I've adjusted today's carb target for your split. Ask me what to eat tonight, grab a fast UK chain pick, or review your progression.",
        createdAt: new Date().toISOString(),
        source: "local",
      },
    ],
  };

  const samData: UserData = {
    profile: samProfile,
    meals: [
      {
        id: "m_sam_1",
        date: today,
        slot: "breakfast",
        name: "Protein Bagel",
        brand: "Warburtons",
        source: "uk_reference",
        servings: 2,
        servingLabel: "1 bagel (90g)",
        macros: { kcal: 474, protein: 24, carbs: 80, fat: 5 },
        loggedAt: `${today}T08:30:00.000Z`,
      },
    ],
    waterByDate: { [today]: 1000 },
    weights: buildSeedWeights(70.1, 0.3),
    plan: createEmptyPlan(),
    sessions: buildSeedSessions(0.82),
    customFoods: [],
    favoriteFoodIds: [],
    coachMessages: [
      {
        id: "cm_sam_welcome",
        role: "assistant",
        content:
          "Hey Sam — you're in a **Lean Bulk** block on Upper/Lower. Plenty of calories left today to fuel strength progression.",
        createdAt: new Date().toISOString(),
        source: "local",
      },
    ],
  };

  const initialGroupChat: GroupChatMessage[] = [
    {
      id: "gc_seed_1",
      userId: wadeProfile.id,
      userName: "Wade",
      avatarInitials: "W",
      accentHex: wadeProfile.accentHex,
      text: "Just hit a fresh bench PR today — feeling sharp on the cut.",
      createdAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
      sharedCard: {
        kind: "pr",
        title: "Barbell Bench Press",
        subtitle: "82.5 kg × 7 · est. 1RM 101.8 kg",
      },
      reactions: { "🔥": ["usr_sam"], "💪": ["usr_sam"] },
    },
    {
      id: "gc_seed_2",
      userId: samProfile.id,
      userName: "Sam",
      avatarInitials: "S",
      accentHex: samProfile.accentHex,
      text: "Big lift mate! Nando's butterfly + spicy rice after legs tonight?",
      createdAt: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
      reactions: { "👏": ["usr_wade"] },
    },
  ];

  return {
    activeUserId: null, // Shows sleek sign-in gate on first load
    users: {
      [wadeProfile.id]: wadeData,
      [samProfile.id]: samData,
    },
    inviteAllowlist: ["wade@example.co.uk", "sam@example.co.uk"],
    groupChat: initialGroupChat,
  };
}

export function createNewUserData(params: {
  id?: string;
  name: string;
  email: string;
  goal?: UserProfile["goal"];
  sex?: UserProfile["sex"];
  age?: number;
  currentWeightKg?: number;
  targetWeightKg?: number;
  heightCm?: number;
  activity?: UserProfile["activity"];
  unit?: UserProfile["unit"];
  preferredChains?: string[];
  dailyWaterGoalMl?: number;
  inviteCode?: string;
  onboarding?: UserProfile["onboarding"];
  approvalStatus?: UserProfile["approvalStatus"];
  isAdmin?: boolean;
}): UserData {
  const today = toIsoDate();
  const id = params.id ?? createId("usr");
  const initials = params.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "U";
  const weightKg = params.currentWeightKg ?? 78;
  const targetWeightKg = params.targetWeightKg ?? weightKg;
  const ob = params.onboarding;
  const waterGoal =
    params.dailyWaterGoalMl ?? Math.max(2000, Math.min(4000, Math.round(weightKg * 35 / 100) * 100));
  const goalText =
    params.goal === "cut"
      ? "fat loss"
      : params.goal === "lean_bulk"
      ? "lean muscle gain"
      : "maintaining & recomposition";

  const coachIntro = ob
    ? `Welcome, **${params.name.trim()}**! I've set up your plan around **${goalText}** (${ob.daysPerWeek} gym days/wk, ${ob.equipment.replace("_", " ")})${
        ob.dietPrefs.length > 0 && !ob.dietPrefs.includes("No restrictions")
          ? `, keeping things **${ob.dietPrefs.join(" / ")}**`
          : ""
      }${
        ob.injuries.length > 0 && !ob.injuries.includes("None")
          ? `, and looking out for your **${ob.injuries.join(", ").toLowerCase()}**`
          : ""
      }. Ask me what to eat or build your first session whenever you're ready.`
    : `Welcome to ${BRAND.name}, **${params.name.trim()}**. Head to **Nutrition** to search UK supermarket & chain foods or snap a plate, and **Train** to set your split and start your lift diary.`;

  return {
    profile: {
      id,
      name: params.name.trim(),
      email: params.email.trim().toLowerCase(),
      avatarInitials: initials,
      accentHex: "#10b981",
      goal: params.goal ?? "maintain",
      sex: params.sex ?? "male",
      age: params.age ?? 28,
      heightCm: params.heightCm ?? 178,
      currentWeightKg: weightKg,
      targetWeightKg,
      activity: params.activity ?? "moderate",
      unit: params.unit ?? "kg",
      trainingDayCarbShiftG: 20,
      manualTargets: null,
      preferredChains:
        params.preferredChains && params.preferredChains.length > 0
          ? params.preferredChains
          : ["Nando's UK", "Tesco", "M&S Food"],
      dailyWaterGoalMl: waterGoal,
      inviteCode: params.inviteCode,
      onboarding: ob,
      approvalStatus: params.approvalStatus ?? "pending",
      isAdmin: params.isAdmin ?? false,
      leaderboardOptIn: false,
      notifPrefs: { squadAlerts: true, approvalAlerts: false, eveningNudge: false },
    },
    meals: [],
    waterByDate: { [today]: 0 },
    weights: [{ id: createId("bw"), date: today, weightKg }],
    plan: createEmptyPlan(),
    sessions: [],
    customFoods: [],
    favoriteFoodIds: [],
    coachMessages: [
      {
        id: createId("cm"),
        role: "assistant",
        content: coachIntro,
        createdAt: new Date().toISOString(),
        source: "local",
      },
    ],
  };
}

export function loadAppState(): AppState {
  if (typeof window === "undefined") {
    return createInitialSeedState();
  }
  try {
    const raw = window.localStorage.getItem(BRAND.storageKey);
    if (!raw) {
      const seed = createInitialSeedState();
      window.localStorage.setItem(BRAND.storageKey, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || typeof parsed !== "object" || !parsed.users) {
      return createInitialSeedState();
    }
    const seed = parsed.groupChat === undefined ? createInitialSeedState() : null;
    const favsResetKey = `${BRAND.storageKey}_favs_clean_v1`;
    const shouldClearSeedFavs = window.localStorage.getItem(favsResetKey) !== "1";
    const normalizedUsers = Object.fromEntries(
      Object.entries(parsed.users).map(([uid, data]) => [
        uid,
        {
          ...data,
          favoriteFoodIds: shouldClearSeedFavs ? [] : data.favoriteFoodIds ?? [],
          profile: {
            ...data.profile,
            approvalStatus: data.profile.approvalStatus ?? "approved",
            isAdmin: data.profile.isAdmin ?? uid === "usr_wade",
          },
        },
      ])
    );
    if (shouldClearSeedFavs) {
      window.localStorage.setItem(favsResetKey, "1");
    }
    return {
      ...parsed,
      users: normalizedUsers,
      groupChat: parsed.groupChat ?? seed?.groupChat ?? [],
    };
  } catch {
    return createInitialSeedState();
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BRAND.storageKey, JSON.stringify(state));
  } catch {
    // Handle storage quota gently (e.g., if user uploads lots of huge photos)
    const stripped: AppState = {
      ...state,
      users: Object.fromEntries(
        Object.entries(state.users).map(([uid, data]) => [
          uid,
          {
            ...data,
            meals: data.meals.map((m) => ({
              ...m,
              photoDataUrl: undefined,
            })),
          },
        ])
      ),
    };
    try {
      window.localStorage.setItem(BRAND.storageKey, JSON.stringify(stripped));
    } catch {
      // Ignore unrecoverable quota error
    }
  }
}

export function exportUserJson(data: UserData): string {
  return JSON.stringify(data, null, 2);
}

export function addCustomFoodToUser(user: UserData, food: FoodItem): UserData {
  return {
    ...user,
    customFoods: [food, ...user.customFoods.filter((f) => f.id !== food.id)],
  };
}

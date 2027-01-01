export type WeightUnit = "kg" | "lb";
export type GoalType = "cut" | "maintain" | "lean_bulk";
export type ActivityLevel = "light" | "moderate" | "active" | "very_active";
export type SexType = "male" | "female" | "other";

export type FoodSource =
  | "open_food_facts"
  | "uk_reference"
  | "label_scan"
  | "ai_estimate"
  | "custom";

export type FoodCategory =
  | "restaurant"
  | "supermarket"
  | "whole_food"
  | "supplement"
  | "meal";

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack" | "drinks";

export interface MacroValues {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  caffeineMg?: number;
}

export interface DailyCheckIn {
  date: string; // YYYY-MM-DD
  steps?: number;
  sleepHours?: number;
  energy?: 1 | 2 | 3 | 4 | 5;
}

export interface BodyMeasurementEntry {
  id: string;
  date: string; // YYYY-MM-DD
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
}

export interface ProgressPhotoFeedback {
  summary: string;
  estimatedBfRange: string;
  strengths: string[];
  focusAreas: string[];
  postureAndSymmetry: string[];
  photoQualityTip: string;
  comparisonHighlights?: string[];
  assessedAt: string;
  source: "gemini" | "local";
}

export interface ProgressPhotoEntry {
  id: string;
  date: string; // YYYY-MM-DD
  angle: "front" | "side" | "back";
  note?: string;
  dataUrl: string;
  aiFeedback?: ProgressPhotoFeedback;
}

export interface SavedRecipe {
  id: string;
  name: string;
  servings: number; // e.g. 4 meal-prep tubs
  slot: MealSlot;
  ingredients: Array<{
    id: string;
    name: string;
    macros: MacroValues;
  }>;
  totalMacros: MacroValues;
}

export interface FoodPer100g {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  sugars?: number;
  saturatedFat?: number;
  fiber?: number;
  salt?: number;
  sodiumMg?: number;
  caffeineMg?: number;
}

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  category: FoodCategory;
  source: FoodSource;
  servingLabel: string;
  servingGrams: number;
  macros: MacroValues; // per 1 serving
  per100g?: FoodPer100g;
  quantity?: string;
  nutriScore?: "a" | "b" | "c" | "d" | "e";
  novaGroup?: 1 | 2 | 3 | 4;
  ingredientsText?: string;
  allergens?: string[];
  labels?: string[];
  stores?: string;
  barcode?: string;
  imageUrl?: string;
  notes?: string;
  verifiedAt?: string;
}

export interface MealLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  slot: MealSlot;
  name: string;
  brand?: string;
  source: FoodSource;
  servings: number;
  servingLabel: string;
  macros: MacroValues; // total logged for this entry
  photoDataUrl?: string;
  imageUrl?: string;
  loggedAt: string; // ISO string
  notes?: string;
  foodId?: string;
}

export interface BodyWeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
}

export type MuscleGroup =
  | "Chest"
  | "Back"
  | "Shoulders"
  | "Quads"
  | "Hamstrings"
  | "Glutes"
  | "Biceps"
  | "Triceps"
  | "Core"
  | "Full Body";

export type EquipmentType =
  | "Barbell"
  | "Dumbbell"
  | "Cable"
  | "Machine"
  | "Bodyweight"
  | "Smith Machine";

export interface ExerciseDefinition {
  id: string;
  name: string;
  muscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: EquipmentType;
  swapGroup: string;
  defaultSets: number;
  defaultReps: string; // e.g. "6-8" or "8-12"
  defaultRestSec: number;
  cue: string;
}

export interface PlannedExercise {
  id: string;
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  targetWeightKg?: number;
  restSec: number;
  supersetGroup?: string; // e.g. "A", "B", "C"
  notes?: string;
}

export interface WorkoutPlanDay {
  id: string;
  dayOfWeek: number; // 0 = Mon ... 6 = Sun
  label: string; // e.g. "Push A", "Rest & Recovery"
  isRest: boolean;
  focus: string;
  estimatedMin: number;
  exercises: PlannedExercise[];
}

export interface LoggedSet {
  id: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  rir?: number; // Reps in Reserve (0-4)
  type: "warmup" | "working" | "failure";
  completed: boolean;
}

export interface LoggedExercise {
  id: string;
  exerciseId: string;
  name: string;
  muscle: MuscleGroup;
  supersetGroup?: string;
  sets: LoggedSet[];
  notes?: string;
}

export interface WorkoutSessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  planDayId?: string;
  title: string;
  startedAt: string;
  finishedAt: string;
  durationMin: number;
  exercises: LoggedExercise[];
  notes?: string;
  totalVolumeKg: number;
  prCount: number;
}

export interface SuggestedMealAction {
  id: string;
  name: string;
  brand?: string;
  servingLabel: string;
  slot: MealSlot;
  macros: MacroValues;
  logged?: boolean;
}

export interface SavedMealCombo {
  id: string;
  name: string;
  slot: MealSlot;
  items: Array<{
    name: string;
    brand?: string;
    source: FoodSource;
    servings: number;
    servingLabel: string;
    macros: MacroValues;
    imageUrl?: string;
  }>;
  totalMacros: MacroValues;
}

export interface CoachMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  source?: "gemini" | "local";
  suggestedMeals?: SuggestedMealAction[];
  imageDataUrl?: string;
}

export interface OnboardingAnswers {
  pace: "gentle" | "steady" | "focused";
  experience: "beginner" | "returning" | "experienced";
  daysPerWeek: number;
  equipment: "full_gym" | "machines" | "dumbbells" | "bodyweight";
  dietPrefs: string[];
  foodAvoids?: string;
  injuries: string[];
  jobActivity: "desk" | "mixed" | "on_feet";
  biggestBlocker: string;
  biggestBlockers?: string[];
  completedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarInitials: string;
  accentHex: string;
  isDemo?: boolean;
  goal: GoalType;
  sex: SexType;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activity: ActivityLevel;
  unit: WeightUnit;
  trainingDayCarbShiftG: number; // extra carbs on training days
  manualTargets?: MacroValues | null;
  preferredChains: string[];
  dailyWaterGoalMl: number;
  inviteCode?: string;
  approvalStatus?: "approved" | "pending" | "denied";
  isAdmin?: boolean;
  leaderboardOptIn?: boolean;
  onboarding?: OnboardingAnswers;
  notifPrefs?: {
    squadAlerts: boolean;
    approvalAlerts: boolean;
    eveningNudge: boolean;
  };
}

export interface GroupChatPoll {
  question: string;
  options: Array<{
    id: string;
    label: string;
    votes: string[]; // array of userIds
  }>;
}

export interface GroupChatMessage {
  id: string;
  userId: string;
  userName: string;
  avatarInitials: string;
  accentHex: string;
  text: string;
  createdAt: string;
  photoDataUrl?: string;
  poll?: GroupChatPoll;
  sharedCard?: {
    kind: "pr" | "workout";
    title: string;
    subtitle: string;
    planDay?: WorkoutPlanDay;
  };
  reactions?: Record<string, string[]>; // emoji -> array of userIds
}

export interface UserData {
  profile: UserProfile;
  meals: MealLogEntry[];
  waterByDate: Record<string, number>;
  checkInsByDate?: Record<string, DailyCheckIn>;
  weights: BodyWeightEntry[];
  measurements?: BodyMeasurementEntry[];
  progressPhotos?: ProgressPhotoEntry[];
  plan: WorkoutPlanDay[];
  sessions: WorkoutSessionLog[];
  customFoods: FoodItem[];
  customExercises?: ExerciseDefinition[];
  exerciseNotes?: Record<string, string>; // pinned gym setup notes keyed by exerciseId
  savedCombos?: SavedMealCombo[];
  savedRecipes?: SavedRecipe[];
  favoriteFoodIds: string[];
  coachMessages: CoachMessage[];
  lastReadSquadAt?: string;
  lastWelcomeDate?: string;
}

export interface AppState {
  activeUserId: string | null;
  users: Record<string, UserData>;
  inviteAllowlist: string[];
  groupChat?: GroupChatMessage[];
}

export interface PhotoAnalysisResult {
  name: string;
  source: "ai_estimate" | "label_scan";
  confidence: "high" | "medium" | "low";
  servingLabel: string;
  servingGrams: number;
  macros: MacroValues;
  components: Array<{
    name: string;
    grams: number;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
  }>;
  reasoning: string;
  isSimulated: boolean;
}

export type ActiveTab = "today" | "nutrition" | "train" | "squad" | "coach" | "settings";

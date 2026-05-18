export type ExerciseType = "strength" | "unilateral" | "timed";

export type ExerciseCategory = "warmupMobility" | "core" | "cardioPlyo" | "upperHeavy" | "lowerHeavy" | "lowerUnilateral" | "upperUnilateral";

export type WorkoutFeeling = "easy" | "normal" | "tired" | "bad";

export type ExerciseGroup = "warmup" | "main" | "accessory" | "core" | "mobility" | "other";

export type SetKind = "warmup" | "working";

export type DailyGoalType = "strength" | "power" | "recovery" | "mobility" | "core" | "skill" | "rest";

export type RecoveryType = "stretch" | "foamRoll" | "mobility" | "massage" | "heat" | "ice" | "other";

export type BodySide = "left" | "right" | "both" | "na";

export interface Exercise {
  id: string;
  name: string;
  category?: ExerciseCategory;
  type: ExerciseType;
  defaultWeightKg?: number;
  defaultReps?: number;
  defaultDurationSec?: number;
  defaultSets: number;
  defaultRestSec?: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  note?: string;
  exercises: PlanExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface PlanExercise {
  id: string;
  exerciseId: string;
  nameSnapshot: string;
  typeSnapshot: ExerciseType;
  group?: ExerciseGroup;
  targetSets: number;
  warmupSets?: number;
  workingSets?: number;
  warmupSetTargets?: PlannedSetTarget[];
  targetWeightKg?: number;
  targetReps?: number;
  targetDurationSec?: number;
  restSec?: number;
  note?: string;
  order: number;
}

export interface PlannedSetTarget {
  id: string;
  setIndex: number;
  weightKg?: number;
  reps?: number;
  durationSec?: number;
}

export interface WorkoutSession {
  id: string;
  planId?: string;
  planName?: string;
  startedAt: string;
  endedAt?: string;
  durationSec?: number;
  feeling?: WorkoutFeeling;
  exercises: SessionExercise[];
  note?: string;
}

export interface SessionExercise {
  id: string;
  sourceExerciseId?: string;
  name: string;
  type: ExerciseType;
  group?: ExerciseGroup;
  targetSets: number;
  warmupTargetSets?: number;
  workingTargetSets?: number;
  warmupSetTargets?: PlannedSetTarget[];
  targetWeightKg?: number;
  targetReps?: number;
  targetDurationSec?: number;
  restSec?: number;
  sets: SessionSet[];
  note?: string;
  order: number;
}

export interface SessionSet {
  id: string;
  setIndex: number;
  setKind?: SetKind;
  side?: "left" | "right";
  weightKg?: number;
  reps?: number;
  targetDurationSec?: number;
  actualDurationSec?: number;
  completed: boolean;
  completedAt?: string;
  note?: string;
}

export interface AppSettings {
  id: "settings";
  theme: "system" | "light" | "dark";
  lastPlanId?: string;
}

export interface DailyGoal {
  id: string;
  date: string;
  type: DailyGoalType;
  focus: string;
  bodyStatus?: string;
  note?: string;
  updatedAt: string;
}

export interface RecoveryEntry {
  id: string;
  date: string;
  type: RecoveryType;
  area: string;
  durationMin?: number;
  note?: string;
  createdAt: string;
}

export interface InjuryEntry {
  id: string;
  date: string;
  bodyPart: string;
  side: BodySide;
  painLevel: number;
  relatedExercise?: string;
  note?: string;
  createdAt: string;
}

export interface ExportPayload {
  version: 1;
  exportedAt: string;
  exercises: Exercise[];
  plans: WorkoutPlan[];
  sessions: WorkoutSession[];
  dailyGoals?: DailyGoal[];
  recoveryEntries?: RecoveryEntry[];
  injuryEntries?: InjuryEntry[];
  settings?: AppSettings;
}

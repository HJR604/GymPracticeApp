import type { Exercise, PlanExercise, SessionExercise, SessionSet, WorkoutPlan, WorkoutSession } from "./models";
import { createId } from "../utils/ids";
import { nowIso } from "../utils/date";

export function createPlanExercise(exercise: Exercise, order: number): PlanExercise {
  return {
    id: createId("plan_exercise"),
    exerciseId: exercise.id,
    nameSnapshot: exercise.name,
    typeSnapshot: exercise.type,
    group: "main",
    targetSets: exercise.defaultSets,
    warmupSets: 0,
    workingSets: exercise.defaultSets,
    warmupSetTargets: [],
    targetWeightKg: exercise.defaultWeightKg,
    targetReps: exercise.defaultReps,
    targetDurationSec: exercise.defaultDurationSec,
    restSec: exercise.defaultRestSec,
    note: exercise.note,
    order
  };
}

export function createSessionFromPlan(plan: WorkoutPlan): WorkoutSession {
  return {
    id: createId("session"),
    planId: plan.id,
    planName: plan.name,
    startedAt: nowIso(),
    exercises: plan.exercises
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((exercise, index) => ({
        id: createId("session_exercise"),
        sourceExerciseId: exercise.exerciseId,
        name: exercise.nameSnapshot,
        type: exercise.typeSnapshot,
        group: exercise.group || "main",
        targetSets: exercise.targetSets,
        warmupTargetSets: exercise.warmupSets ?? 0,
        workingTargetSets: exercise.workingSets ?? exercise.targetSets,
        warmupSetTargets: exercise.warmupSetTargets,
        sets: [],
        note: exercise.note,
        order: index,
        targetWeightKg: exercise.targetWeightKg,
        targetReps: exercise.targetReps,
        targetDurationSec: exercise.targetDurationSec,
        restSec: exercise.restSec
      })) as SessionExercise[]
  };
}

export function createSessionExerciseFromExercise(exercise: Exercise, order: number): SessionExercise {
  return {
    id: createId("session_exercise"),
    sourceExerciseId: exercise.id,
    name: exercise.name,
    type: exercise.type,
    group: "main",
    targetSets: exercise.defaultSets,
    warmupTargetSets: 0,
    workingTargetSets: exercise.defaultSets,
    targetWeightKg: exercise.defaultWeightKg,
    targetReps: exercise.defaultReps,
    targetDurationSec: exercise.defaultDurationSec,
    restSec: exercise.defaultRestSec,
    sets: [],
    note: exercise.note,
    order
  };
}

export function nextSetIndex(sets: SessionSet[], side?: "left" | "right", setKind: "warmup" | "working" = "working") {
  return sets.filter((set) => set.side === side && (set.setKind || "working") === setKind).length + 1;
}

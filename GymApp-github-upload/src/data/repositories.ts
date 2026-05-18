import type { AppSettings, DailyGoal, Exercise, InjuryEntry, RecoveryEntry, WorkoutPlan, WorkoutSession } from "../domain/models";
import { dbPromise } from "./db";

const ACTIVE_DRAFT_ID = "active-session";

export async function listExercises() {
  return (await (await dbPromise).getAll("exercises")).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveExercise(exercise: Exercise) {
  return (await dbPromise).put("exercises", exercise);
}

export async function deleteExercise(id: string) {
  return (await dbPromise).delete("exercises", id);
}

export async function listPlans() {
  return (await (await dbPromise).getAll("plans")).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function savePlan(plan: WorkoutPlan) {
  return (await dbPromise).put("plans", plan);
}

export async function deletePlan(id: string) {
  return (await dbPromise).delete("plans", id);
}

export async function listSessions() {
  return (await (await dbPromise).getAll("sessions")).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export async function saveSession(session: WorkoutSession) {
  return (await dbPromise).put("sessions", session);
}

export async function getSettings() {
  return (await dbPromise).get("settings", "settings");
}

export async function saveSettings(settings: AppSettings) {
  return (await dbPromise).put("settings", settings);
}

export async function getActiveDraft() {
  return (await dbPromise).get("drafts", ACTIVE_DRAFT_ID);
}

export async function saveActiveDraft(session: WorkoutSession) {
  return (await dbPromise).put("drafts", { ...session, id: ACTIVE_DRAFT_ID });
}

export async function clearActiveDraft() {
  return (await dbPromise).delete("drafts", ACTIVE_DRAFT_ID);
}

export async function listDailyGoals() {
  return (await (await dbPromise).getAll("dailyGoals")).sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveDailyGoal(goal: DailyGoal) {
  return (await dbPromise).put("dailyGoals", goal);
}

export async function listRecoveryEntries() {
  return (await (await dbPromise).getAll("recoveryEntries")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveRecoveryEntry(entry: RecoveryEntry) {
  return (await dbPromise).put("recoveryEntries", entry);
}

export async function deleteRecoveryEntry(id: string) {
  return (await dbPromise).delete("recoveryEntries", id);
}

export async function listInjuryEntries() {
  return (await (await dbPromise).getAll("injuryEntries")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveInjuryEntry(entry: InjuryEntry) {
  return (await dbPromise).put("injuryEntries", entry);
}

export async function deleteInjuryEntry(id: string) {
  return (await dbPromise).delete("injuryEntries", id);
}

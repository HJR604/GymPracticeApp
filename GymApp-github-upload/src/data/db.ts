import { openDB, type DBSchema } from "idb";
import type { AppSettings, DailyGoal, Exercise, InjuryEntry, RecoveryEntry, WorkoutPlan, WorkoutSession } from "../domain/models";

interface GymDb extends DBSchema {
  exercises: {
    key: string;
    value: Exercise;
    indexes: { "by-updated": string };
  };
  plans: {
    key: string;
    value: WorkoutPlan;
    indexes: { "by-updated": string };
  };
  sessions: {
    key: string;
    value: WorkoutSession;
    indexes: { "by-started": string };
  };
  settings: {
    key: string;
    value: AppSettings;
  };
  drafts: {
    key: string;
    value: WorkoutSession;
  };
  dailyGoals: {
    key: string;
    value: DailyGoal;
    indexes: { "by-date": string };
  };
  recoveryEntries: {
    key: string;
    value: RecoveryEntry;
    indexes: { "by-date": string };
  };
  injuryEntries: {
    key: string;
    value: InjuryEntry;
    indexes: { "by-date": string };
  };
}

export const dbPromise = openDB<GymDb>("gym-app-db", 2, {
  upgrade(db) {
    if (!db.objectStoreNames.contains("exercises")) {
      const exercises = db.createObjectStore("exercises", { keyPath: "id" });
      exercises.createIndex("by-updated", "updatedAt");
    }

    if (!db.objectStoreNames.contains("plans")) {
      const plans = db.createObjectStore("plans", { keyPath: "id" });
      plans.createIndex("by-updated", "updatedAt");
    }

    if (!db.objectStoreNames.contains("sessions")) {
      const sessions = db.createObjectStore("sessions", { keyPath: "id" });
      sessions.createIndex("by-started", "startedAt");
    }

    if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "id" });
    if (!db.objectStoreNames.contains("drafts")) db.createObjectStore("drafts", { keyPath: "id" });

    if (!db.objectStoreNames.contains("dailyGoals")) {
      const dailyGoals = db.createObjectStore("dailyGoals", { keyPath: "id" });
      dailyGoals.createIndex("by-date", "date");
    }

    if (!db.objectStoreNames.contains("recoveryEntries")) {
      const recoveryEntries = db.createObjectStore("recoveryEntries", { keyPath: "id" });
      recoveryEntries.createIndex("by-date", "date");
    }

    if (!db.objectStoreNames.contains("injuryEntries")) {
      const injuryEntries = db.createObjectStore("injuryEntries", { keyPath: "id" });
      injuryEntries.createIndex("by-date", "date");
    }
  }
});

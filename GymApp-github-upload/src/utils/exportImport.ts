import type { ExportPayload } from "../domain/models";
import { dbPromise } from "../data/db";

export async function buildExportPayload(): Promise<ExportPayload> {
  const db = await dbPromise;
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    exercises: await db.getAll("exercises"),
    plans: await db.getAll("plans"),
    sessions: await db.getAll("sessions"),
    dailyGoals: await db.getAll("dailyGoals"),
    recoveryEntries: await db.getAll("recoveryEntries"),
    injuryEntries: await db.getAll("injuryEntries"),
    settings: await db.get("settings", "settings")
  };
}

export async function importPayload(payload: ExportPayload) {
  if (payload.version !== 1) {
    throw new Error("不支持的备份版本");
  }

  const db = await dbPromise;
  const tx = db.transaction(["exercises", "plans", "sessions", "dailyGoals", "recoveryEntries", "injuryEntries", "settings"], "readwrite");
  await Promise.all([
    tx.objectStore("exercises").clear(),
    tx.objectStore("plans").clear(),
    tx.objectStore("sessions").clear(),
    tx.objectStore("dailyGoals").clear(),
    tx.objectStore("recoveryEntries").clear(),
    tx.objectStore("injuryEntries").clear(),
    tx.objectStore("settings").clear()
  ]);

  await Promise.all(payload.exercises.map((item) => tx.objectStore("exercises").put(item)));
  await Promise.all(payload.plans.map((item) => tx.objectStore("plans").put(item)));
  await Promise.all(payload.sessions.map((item) => tx.objectStore("sessions").put(item)));
  await Promise.all((payload.dailyGoals || []).map((item) => tx.objectStore("dailyGoals").put(item)));
  await Promise.all((payload.recoveryEntries || []).map((item) => tx.objectStore("recoveryEntries").put(item)));
  await Promise.all((payload.injuryEntries || []).map((item) => tx.objectStore("injuryEntries").put(item)));
  if (payload.settings) {
    await tx.objectStore("settings").put(payload.settings);
  }
  await tx.done;
}

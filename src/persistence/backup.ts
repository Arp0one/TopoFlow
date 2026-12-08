import type { Project } from "../domain/model";

/** Projects live only in this browser: these helpers reduce the risk of losing them. */
const backupKey = (id: string) => `topoflow-backup:${id}`;
const editsKey = (id: string) => `topoflow-backup-edits:${id}`;
/** Modifications without a full JSON export before the Export button shows its reminder dot. */
export const EDITS_BEFORE_REMINDER = 20;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable (private browsing): the reminder simply starts over next visit.
  }
}

let persistRequested = false;
/** Asks the browser not to evict IndexedDB under storage pressure or inactivity (Safari clears it after 7 idle days otherwise). */
export async function requestPersistentStorage() {
  if (persistRequested || !navigator.storage?.persist) return;
  persistRequested = true;
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    // Refused or unsupported: storage stays « best effort », which is the browser default.
  }
}

/** Date (ISO) of the project's last full JSON export, if any. */
export function lastBackup(projectId: string) {
  return read(backupKey(projectId));
}

export function markBackedUp(projectId: string) {
  write(backupKey(projectId), new Date().toISOString());
  write(editsKey(projectId), "0");
}

export const editsSinceBackup = (projectId: string) => Number(read(editsKey(projectId))) || 0;

export function recordEdit(projectId: string) {
  write(editsKey(projectId), String(editsSinceBackup(projectId) + 1));
}

/** "Later": counts again from zero, so the reminder comes back after another batch of changes. */
export function snoozeBackupReminder(projectId: string) {
  write(editsKey(projectId), "0");
}

const isEmpty = (project: Project) => !project.devices.length && !project.plans.length;

/** Non-blocking reminder: enough changes since the last full export, never for an empty project. */
export function needsBackup(project: Project) {
  return !isEmpty(project) && editsSinceBackup(project.id) >= EDITS_BEFORE_REMINDER;
}

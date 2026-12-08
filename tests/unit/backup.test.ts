import { beforeEach, describe, expect, it, vi } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";
import {
  EDITS_BEFORE_REMINDER,
  editsSinceBackup,
  lastBackup,
  markBackedUp,
  needsBackup,
  recordEdit,
  snoozeBackupReminder,
} from "../../src/persistence/backup";

function project(devices: number) {
  const p = blankProject("sauvegarde");
  for (let i = 0; i < devices; i++) p.devices.push(makeDevice("server", `S${i}`));
  return p;
}

describe("backup reminder", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });
  it("never reminds about an empty project", () => {
    const p = project(0);
    for (let i = 0; i < 50; i++) recordEdit(p.id);
    expect(needsBackup(p)).toBe(false);
  });
  it("reminds after a batch of modifications without export", () => {
    const p = project(1);
    for (let i = 1; i < EDITS_BEFORE_REMINDER; i++) recordEdit(p.id);
    expect(needsBackup(p)).toBe(false);
    recordEdit(p.id);
    expect(needsBackup(p)).toBe(true);
  });
  it("a full export resets the count and records its date", () => {
    const p = project(3);
    expect(lastBackup(p.id)).toBeNull();
    for (let i = 0; i < EDITS_BEFORE_REMINDER; i++) recordEdit(p.id);
    markBackedUp(p.id);
    expect(needsBackup(p)).toBe(false);
    expect(editsSinceBackup(p.id)).toBe(0);
    expect(Date.parse(lastBackup(p.id)!)).toBeLessThanOrEqual(Date.now());
  });
  it('"Later" waits for another batch of modifications', () => {
    const p = project(3);
    for (let i = 0; i < EDITS_BEFORE_REMINDER; i++) recordEdit(p.id);
    snoozeBackupReminder(p.id);
    expect(needsBackup(p)).toBe(false);
    expect(lastBackup(p.id)).toBeNull();
  });
});

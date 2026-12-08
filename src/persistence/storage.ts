import { openDB } from "idb";
import { parseProject, uid, type Project, type CustomIcon } from "../domain/model";
import type { FileStamp, ProjectFileHandle } from "./projectFile";
const db = () =>
  openDB("topoflow", 1, {
    upgrade(db) {
      db.createObjectStore("projects", { keyPath: "id" });
      db.createObjectStore("settings");
      db.createObjectStore("icons", { keyPath: "id" });
    },
  });
/**
 * Key of a project's file link in "settings". Not a store of its own: a new store means a new
 * database version, which stays blocked as long as a tab of the previous release is open.
 */
const fileKey = (projectId: string) => `file:${projectId}`;
/** Key of a project's earlier versions in "settings": see `fileKey` for why not a store of their own. */
const versionsKey = (projectId: string) => `versions:${projectId}`;
/** Key of what a project's file held when it was last read or written, to notice a change made elsewhere. */
const fileStampKey = (projectId: string) => `file-stamp:${projectId}`;
/** Key of a project's revision: a new one at every save, to notice a save made by another tab. */
const revisionKey = (projectId: string) => `revision:${projectId}`;
/** The revision each project read from the storage had; empty when it had none. */
const revisions = new WeakMap<Project, string>();
/** A new version at most this often, and how many are kept. */
const VERSION_INTERVAL_MS = 30 * 60 * 1000;
const VERSIONS_KEPT = 20;
/** Plan backgrounds make versions heavy: over this length of JSON, the oldest ones go. */
const VERSIONS_MAX_CHARS = 64_000_000;
/** When each project last had a version kept, during this visit. */
const lastKept = new Map<string, number>();
/** `size` is the project's length as JSON, kept so that the total can be added up without measuring them all. */
export type ProjectVersion = { at: string; project: Project; size: number };

/** The versions to store after adding one: the latest always stays, then as many as the limits allow. */
export function versionsToKeep(added: ProjectVersion, kept: ProjectVersion[]) {
  let total = added.size;
  const older = kept.slice(0, VERSIONS_KEPT - 1).filter((version) => (total += version.size) <= VERSIONS_MAX_CHARS);
  return [added, ...older];
}
export type UnreadableProject = { id: string; name: string; record: unknown };

/** The active project is stored but fails validation (the storage itself works). */
export class UnreadableProjectError extends Error {}

/**
 * A project that would not open again: it fails the checks applied to an imported file. It is
 * not saved, so a faulty change can never make the stored project unreadable.
 */
export class InvalidProjectError extends Error {}

/** Another tab saved the project since this one last read or wrote it: nothing was written. */
export class ProjectChangedError extends Error {}

function describeUnreadable(record: unknown): UnreadableProject {
  const raw = (record ?? {}) as { id?: unknown; name?: unknown };
  return {
    id: typeof raw.id === "string" ? raw.id : "",
    name: typeof raw.name === "string" && raw.name ? raw.name.slice(0, 160) : "topoflow",
    record,
  };
}

export const repository = {
  /**
   * Returns the project's new revision. `known` is the revision this tab last read or wrote: the
   * save is refused when another tab has saved since. Without it, the stored project is replaced.
   */
  async save(project: Project, known?: string): Promise<string> {
    // Every saved project must open again later: it gets the same checks as an imported file.
    try {
      parseProject(project);
    } catch (problem) {
      throw new InvalidProjectError(problem instanceof Error ? problem.message : String(problem));
    }
    const d = await db();
    const tx = d.transaction(["projects", "settings", "icons"], "readwrite");
    const stored = await tx.objectStore("settings").get(revisionKey(project.id));
    if (known !== undefined && stored !== undefined && stored !== known) {
      await tx.done;
      throw new ProjectChangedError();
    }
    const revision = uid();
    await tx.objectStore("settings").put(revision, revisionKey(project.id));
    await tx.objectStore("projects").put(project);
    await tx.objectStore("settings").put(project.id, "active");
    for (const icon of project.icons) await tx.objectStore("icons").put(icon);
    await tx.done;
    return revision;
  },
  /** The revision a project had when it was read; undefined when it does not come from the storage. */
  revisionOf: (project: Project) => revisions.get(project),
  /** One project and its revision, read together. */
  async read(id: string): Promise<Project | null> {
    const tx = (await db()).transaction(["projects", "settings"]);
    const [record, revision] = await Promise.all([tx.objectStore("projects").get(id), tx.objectStore("settings").get(revisionKey(id))]);
    if (!record) return null;
    let project: Project;
    try {
      project = parseProject(record);
    } catch {
      throw new UnreadableProjectError();
    }
    revisions.set(project, revision ?? "");
    return project;
  },
  /**
   * One stored project that no longer validates must not hide the others: it is listed apart,
   * with its raw record, so the user can still download it.
   */
  async list(): Promise<{ projects: Project[]; unreadable: UnreadableProject[] }> {
    const projects: Project[] = [];
    const unreadable: UnreadableProject[] = [];
    const tx = (await db()).transaction(["projects", "settings"]);
    const records = await tx.objectStore("projects").getAll();
    const stored = await Promise.all(records.map((record) => tx.objectStore("settings").get(revisionKey(String(record?.id)))));
    for (const [index, record] of records.entries()) {
      try {
        const project = parseProject(record);
        revisions.set(project, stored[index] ?? "");
        projects.push(project);
      } catch {
        unreadable.push(describeUnreadable(record));
      }
    }
    projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { projects, unreadable };
  },
  async active(): Promise<Project | null> {
    const id = await (await db()).get("settings", "active");
    return id ? this.read(id) : null;
  },
  async icons(): Promise<CustomIcon[]> {
    return (await db()).getAll("icons");
  },
  async deleteIcon(id: string) {
    await (await db()).delete("icons", id);
  },
  /** Earlier versions of a project, the latest first. */
  async versions(projectId: string): Promise<ProjectVersion[]> {
    return ((await (await db()).get("settings", versionsKey(projectId))) as ProjectVersion[] | undefined) ?? [];
  },
  /** Keeps a version of the project, unless the last one is recent (`always`: even then). */
  async keepVersion(project: Project, now = new Date(), always = false) {
    const recent = (time: number | undefined) => time !== undefined && now.getTime() - time < VERSION_INTERVAL_MS;
    // Called at every save: the stored versions, which can be heavy, are only read when needed.
    if (!always && recent(lastKept.get(project.id))) return;
    const kept = await this.versions(project.id);
    const latest = kept[0] && new Date(kept[0].at).getTime();
    if (latest !== undefined) lastKept.set(project.id, latest);
    if (!always && recent(latest)) return;
    const added: ProjectVersion = { at: now.toISOString(), project, size: JSON.stringify(project).length };
    await (await db()).put("settings", versionsToKeep(added, kept), versionsKey(project.id));
    lastKept.set(project.id, now.getTime());
  },
  /** The file of the computer a project is saved in, if any. */
  async fileHandle(projectId: string): Promise<ProjectFileHandle | undefined> {
    return (await db()).get("settings", fileKey(projectId));
  },
  async saveFileHandle(projectId: string, handle: ProjectFileHandle) {
    await (await db()).put("settings", handle, fileKey(projectId));
  },
  async fileStamp(projectId: string): Promise<FileStamp | undefined> {
    return (await db()).get("settings", fileStampKey(projectId));
  },
  async saveFileStamp(projectId: string, stamp: FileStamp) {
    await (await db()).put("settings", stamp, fileStampKey(projectId));
  },
  async removeFileHandle(projectId: string) {
    const d = await db();
    await d.delete("settings", fileKey(projectId));
    await d.delete("settings", fileStampKey(projectId));
  },
  /** Removes one saved project (never the one being edited: the editor would save it back). */
  async deleteProject(id: string) {
    const d = await db();
    const tx = d.transaction(["projects", "settings"], "readwrite");
    await tx.objectStore("projects").delete(id);
    await tx.objectStore("settings").delete(fileKey(id));
    await tx.objectStore("settings").delete(fileStampKey(id));
    await tx.objectStore("settings").delete(revisionKey(id));
    await tx.objectStore("settings").delete(versionsKey(id));
    lastKept.delete(id);
    if ((await tx.objectStore("settings").get("active")) === id) await tx.objectStore("settings").delete("active");
    await tx.done;
  },
  /** Empties every store of this browser's TopoFlow data: projects, logos, settings and file links (the files themselves stay). */
  async clearAll() {
    const d = await db();
    const tx = d.transaction(["projects", "settings", "icons"], "readwrite");
    lastKept.clear();
    await Promise.all([tx.objectStore("projects").clear(), tx.objectStore("settings").clear(), tx.objectStore("icons").clear()]);
    await tx.done;
  },
};

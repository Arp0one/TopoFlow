import type { Project } from "../domain/model";

/**
 * Saving a project in a real file of the computer, through the browser's File System Access API.
 * Chrome and Edge offer it; Firefox and Safari do not, and keep the JSON export.
 * The browser asks the user before anything is read or written.
 */

/** The API is missing from TypeScript's list: only what is used here. */
type PickerOptions = { suggestedName?: string; types: { description: string; accept: Record<string, string[]> }[] };
type FilePermission = { mode: "readwrite" };
export type ProjectFileHandle = FileSystemFileHandle & {
  queryPermission(options: FilePermission): Promise<PermissionState>;
  requestPermission(options: FilePermission): Promise<PermissionState>;
};
type FilePickers = {
  showSaveFilePicker(options: PickerOptions): Promise<ProjectFileHandle>;
  showOpenFilePicker(options: PickerOptions): Promise<ProjectFileHandle[]>;
};
const pickers = () => window as unknown as FilePickers;

const PROJECT_FILES = [{ description: "Projet TopoFlow", accept: { "application/json": [".json"] } }];
const READ_WRITE: FilePermission = { mode: "readwrite" };

export const fileSavingSupported = () => typeof window !== "undefined" && "showSaveFilePicker" in window;

/** The user closed the file picker: not an error. */
export const pickerCancelled = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

export const chooseNewFile = (suggestedName: string) => pickers().showSaveFilePicker({ suggestedName, types: PROJECT_FILES });

export async function chooseExistingFile() {
  const [handle] = await pickers().showOpenFilePicker({ types: PROJECT_FILES });
  return handle;
}

/** Whether the file can be written now, without asking. */
export const canWrite = async (handle: ProjectFileHandle) => (await handle.queryPermission(READ_WRITE)) === "granted";

/** Asks the user; must follow a click. After a browser restart the permission has to be given again. */
export const askToWrite = async (handle: ProjectFileHandle) => (await handle.requestPermission(READ_WRITE)) === "granted";

/** What the file held when TopoFlow last read or wrote it. */
export type FileStamp = { lastModified: number; size: number; digest: string };

/** The file was changed by something else (another computer, a colleague, another program): nothing was written. */
export class FileChangedError extends Error {}

const digest = async (content: BufferSource) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", content))].map((byte) => byte.toString(16).padStart(2, "0")).join("");

export const stampOf = async (file: File): Promise<FileStamp> => ({
  lastModified: file.lastModified,
  size: file.size,
  digest: await digest(await file.arrayBuffer()),
});

/** Same date and size: untouched. Otherwise its content tells, as a synchronised folder may only change the date. */
export async function fileUnchanged(file: File, known: FileStamp) {
  if (file.size !== known.size) return false;
  return file.lastModified === known.lastModified || (await digest(await file.arrayBuffer())) === known.digest;
}

/** One tab at a time works on a project's file, from the check of its content to its new stamp. */
export async function withFileLock<T>(projectId: string, work: () => Promise<T>): Promise<T> {
  if (!navigator.locks) return work();
  return await navigator.locks.request(`topoflow-file:${projectId}`, work);
}

/**
 * Replaces the content of the file, unless it is no longer what `known` describes; returns its
 * new stamp. The browser only swaps the content once fully written.
 */
export async function writeProjectFile(
  handle: ProjectFileHandle,
  project: Project,
  toJson: (project: Project) => string,
  known?: FileStamp,
): Promise<FileStamp> {
  if (known && !(await fileUnchanged(await handle.getFile(), known))) throw new FileChangedError();
  const content = new TextEncoder().encode(toJson(project));
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
  // The size and the digest are those of what was written: a change made just after it still shows.
  return { lastModified: (await handle.getFile()).lastModified, size: content.byteLength, digest: await digest(content) };
}

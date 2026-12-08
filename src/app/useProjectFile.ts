import { useCallback, useEffect, useRef, useState } from "react";
import { parseProject, type Project } from "../domain/model";
import { withBundledLogoReferences } from "../shared/logos/defaultLogos";
import { markBackedUp } from "../persistence/backup";
import {
  askToWrite,
  canWrite,
  chooseNewFile,
  FileChangedError,
  fileUnchanged,
  pickerCancelled,
  stampOf,
  withFileLock,
  writeProjectFile,
  type ProjectFileHandle,
} from "../persistence/projectFile";
import { repository } from "../persistence/storage";
import { projectFileName, projectJson } from "../shared/lib/download";

/**
 * - `none`: the project is only in this browser;
 * - `saved`: its file is up to date; `writing`: it is being written;
 * - `permission`: the browser needs the user's agreement again (after a restart);
 * - `changed`: something else changed the file; nothing is written in it until the person chooses;
 * - `failed`: the file could not be written (moved, deleted, disk full…).
 */
export type ProjectFileStatus = "none" | "saved" | "writing" | "permission" | "changed" | "failed";

/** Delay after the browser save before writing the file: a burst of changes makes one write. */
const WRITE_DELAY_MS = 800;

const toJson = (project: Project) => projectJson(withBundledLogoReferences(project));

/**
 * Keeps a project in step with its file on the computer. The browser save comes first (it checks
 * the project, see `repository.save`), so only a project that opens again reaches the file.
 */
export function useProjectFile(project: Project, savedInBrowser: boolean) {
  const [handle, setHandle] = useState<ProjectFileHandle>();
  const [status, setStatus] = useState<ProjectFileStatus>("none");
  const written = useRef<Project | undefined>(undefined);
  const latest = useRef(project);
  latest.current = project;
  /** The question about a file changed elsewhere: asked once, then again from the header. */
  const [asking, setAsking] = useState(false);
  /** Changes with every new link, so that the check of an earlier one is dropped. */
  const link = useRef(0);
  const reportChange = useCallback(() => {
    setStatus("changed");
    setAsking(true);
  }, []);

  /** `replace`: writes whatever the file now holds, as the person asked for it. */
  const write = useCallback(
    async (target: ProjectFileHandle, replace = false) => {
      const current = latest.current;
      setStatus("writing");
      try {
        await withFileLock(current.id, async () => {
          const known = replace ? undefined : await repository.fileStamp(current.id);
          await repository.saveFileStamp(current.id, await writeProjectFile(target, current, toJson, known));
        });
        written.current = current;
        markBackedUp(current.id);
        setStatus("saved");
      } catch (problem) {
        if (problem instanceof FileChangedError) {
          reportChange();
          return;
        }
        console.error("TopoFlow: the project file could not be written.", problem);
        setStatus("failed");
      }
    },
    [reportChange],
  );

  // Another project: find its file, if it has one.
  const projectId = project.id;
  useEffect(() => {
    const mine = ++link.current;
    let dropped = false;
    const cancelled = () => dropped || link.current !== mine;
    setHandle(undefined);
    setStatus("none");
    setAsking(false);
    written.current = undefined;
    (async () => {
      const stored = await repository.fileHandle(projectId).catch(() => undefined);
      if (cancelled() || !stored) return;
      const allowed = await canWrite(stored).catch(() => false);
      if (cancelled()) return;
      setHandle(stored);
      // Nothing to write yet: the file was up to date when the project was left.
      if (allowed) written.current = latest.current;
      setStatus(allowed ? "saved" : "permission");
      if (!allowed) return;
      // It may have changed since: better said before any work than at the first save. A file that
      // cannot be read is reported when it is written.
      const unchanged = await withFileLock(projectId, async () => {
        const known = await repository.fileStamp(projectId);
        return !known || fileUnchanged(await stored.getFile(), known);
      }).catch(() => true);
      if (!cancelled() && !unchanged) reportChange();
    })();
    return () => {
      dropped = true;
    };
  }, [projectId, reportChange]);

  // Every change, once saved in the browser, goes to the file.
  useEffect(() => {
    if (!handle || !savedInBrowser || status === "permission" || status === "changed" || written.current === project) return;
    const timer = setTimeout(() => void write(handle), WRITE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [handle, project, savedInBrowser, status, write]);

  /** Ties a project to a file: one it was just opened from, or one to write at once. */
  const attach = useCallback(
    async (projectIdToLink: string, target: ProjectFileHandle, openedFrom?: File) => {
      link.current++;
      setAsking(false);
      if (openedFrom) await repository.saveFileStamp(projectIdToLink, await stampOf(openedFrom)).catch(() => {});
      await repository.saveFileHandle(projectIdToLink, target).catch((problem) => console.warn("TopoFlow: file link not kept.", problem));
      setHandle(target);
      if (!openedFrom) {
        await write(target, true);
        return;
      }
      // Already up to date, but maybe only readable so far.
      const allowed = await canWrite(target).catch(() => false);
      written.current = allowed ? latest.current : undefined;
      setStatus(allowed ? "saved" : "permission");
    },
    [write],
  );

  /** « Enregistrer sous »: asks where to save; must follow a click or a key press. */
  const chooseFile = useCallback(async () => {
    try {
      await attach(latest.current.id, await chooseNewFile(projectFileName(latest.current)));
    } catch (problem) {
      if (!pickerCancelled(problem)) throw problem;
    }
  }, [attach]);

  /** After a browser restart: asks again for the right to write in the file. */
  const reconnect = useCallback(async () => {
    if (handle && (await askToWrite(handle))) await write(handle);
  }, [handle, write]);

  /** Ctrl / ⌘ S: writes the file now, or asks where to save. */
  const saveNow = useCallback(async () => {
    if (status === "permission") await reconnect();
    else if (status === "changed") setAsking(true);
    else if (handle) await write(handle);
    else await chooseFile();
  }, [chooseFile, handle, reconnect, status, write]);

  /**
   * The file was changed elsewhere: keeps one version; the other one goes to the project's history.
   * `apply` puts the file's version in the editor and tells whether it could.
   */
  const resolveChange = useCallback(
    async (keep: "mine" | "theirs", apply: (project: Project) => boolean) => {
      if (!handle) return false;
      const mine = latest.current;
      const file = await handle.getFile();
      const read = async () => ({ ...parseProject(JSON.parse(await file.text())), id: mine.id });
      if (keep === "mine") {
        // A file that is no longer a project has no version worth keeping.
        const theirs = await read().catch(() => undefined);
        if (theirs) await repository.keepVersion(theirs, new Date(), true);
        setAsking(false);
        await write(handle, true);
        return true;
      }
      const theirs = await read();
      await repository.keepVersion(mine, new Date(), true);
      if (!apply(theirs)) return false;
      await repository.saveFileStamp(mine.id, await stampOf(file));
      setAsking(false);
      setStatus("saved");
      return true;
    },
    [handle, write],
  );

  /** The project stays in the browser; its file stays where it is, no longer updated. */
  const unlink = useCallback(async () => {
    await repository.removeFileHandle(latest.current.id).catch(() => {});
    link.current++;
    setHandle(undefined);
    setStatus("none");
    setAsking(false);
  }, []);

  // A change on its way to the file is not « saved » yet.
  const pending = status === "saved" && written.current !== project;
  return {
    status: pending ? ("writing" as const) : status,
    name: handle?.name,
    attach,
    chooseFile,
    reconnect,
    saveNow,
    unlink,
    asking,
    ask: setAsking,
    resolveChange,
  };
}

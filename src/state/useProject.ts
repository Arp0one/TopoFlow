import { normalizeLayout } from "../domain/layout";
import { validatePhysicalLinks } from "../domain/physicalLinks";
import { useCallback, useEffect, useRef, useState } from "react";
import { blankProject, type Project } from "../domain/model";
import { listenToOtherTabs } from "../persistence/projectTabs";
import { InvalidProjectError, ProjectChangedError, repository, UnreadableProjectError } from "../persistence/storage";

/** The same project, whatever part of the diagram is on screen: each tab keeps its own view of it. */
const sameContent = (a: Project, b: Project) => {
  const content = (p: Project) => JSON.stringify({ ...p, updatedAt: "", view: { ...p.view, viewport: null } });
  return a === b || content(a) === content(b);
};
export function useProject() {
  const [project, setProject] = useState<Project>(blankProject);
  const current = useRef(project);
  const history = useRef<{ past: Project[]; future: Project[] }>({
    past: [],
    future: [],
  });
  const [tick, setTick] = useState(0);
  const [ready, setReady] = useState(false);
  const [saveState, setSaveState] = useState("Chargement…");
  const [error, setError] = useState("");
  const persistQueue = useRef<Promise<boolean>>(Promise.resolve(true));
  /** The last version written to storage: what a change refused by the checks goes back to. */
  const lastSaved = useRef<Project | null>(null);
  /** The revision of each project this tab last read or wrote; a project absent from here replaces the stored one. */
  const revisions = useRef(new Map<string, string>());
  /** The version another tab saved while this one had changes of its own: the person chooses. */
  const [conflict, setConflict] = useState<Project | null>(null);
  const otherTabs = useRef<ReturnType<typeof listenToOtherTabs> | null>(null);
  const replace = useCallback((p: Project) => {
    current.current = p;
    setProject(p);
  }, []);
  /** Takes the version another tab saved. Undoing from here would take its changes back, so the history starts again. */
  const adopt = useCallback(
    (theirs: Project) => {
      revisions.current.set(theirs.id, repository.revisionOf(theirs) ?? "");
      const mine = current.current;
      if (sameContent(mine, theirs)) {
        lastSaved.current = mine;
      } else {
        const next = { ...theirs, view: { ...theirs.view, viewport: mine.view.viewport } };
        history.current = { past: [], future: [] };
        lastSaved.current = next;
        replace(next);
        setTick((t) => t + 1);
      }
      setConflict(null);
      setSaveState("Enregistré sur cet appareil");
    },
    [replace],
  );
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await repository.active();
        if (!cancelled && saved) {
          revisions.current.set(saved.id, repository.revisionOf(saved) ?? "");
          lastSaved.current = saved;
          replace(normalizeLayout(saved));
        }
      } catch (error) {
        if (!cancelled)
          setError(
            error instanceof UnreadableProjectError
              ? "Le dernier projet ouvert n’a pas pu être chargé. Une copie reste téléchargeable dans « Mes projets »."
              : "Le stockage local est indisponible. Exportez votre projet en JSON pour le conserver.",
          );
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [replace]);
  const save = useCallback(
    (p: Project) => {
      setSaveState("Enregistrement…");
      persistQueue.current = persistQueue.current
        .catch(() => {})
        .then(async () => {
          // Nothing new to store: writing it again would only look like a change to the other tabs.
          if (lastSaved.current === p) {
            if (current.current === p) setSaveState("Enregistré sur cet appareil");
            return true;
          }
          revisions.current.set(p.id, await repository.save(p, revisions.current.get(p.id)));
          lastSaved.current = p;
          setConflict(null);
          otherTabs.current?.tell(p.id);
          if (current.current === p) setSaveState("Enregistré sur cet appareil");
          // An empty project has nothing worth going back to; a failure here costs nothing.
          if (p.devices.length) void repository.keepVersion(p).catch(() => {});
          return true;
        })
        .catch(async (problem) => {
          if (problem instanceof ProjectChangedError) {
            const theirs = await repository.read(p.id).catch(() => null);
            if (current.current.id !== p.id) return false;
            // Only the view moved here: nothing to lose.
            if (theirs && lastSaved.current && sameContent(current.current, lastSaved.current)) {
              adopt(theirs);
              return true;
            }
            if (theirs) setConflict(theirs);
            setSaveState("Échec de sauvegarde");
            return false;
          }
          if (problem instanceof InvalidProjectError) {
            // A bug produced an inconsistent project: go back to the last saved version rather
            // than keep editing something that could not be opened again.
            console.error("TopoFlow: change refused by the project checks.", problem.message);
            // (Only a version of the same project: another one may have been opened since.)
            if (current.current === p && lastSaved.current?.id === p.id) {
              replace(lastSaved.current);
              setSaveState("Enregistré sur cet appareil");
            } else setSaveState("Échec de sauvegarde");
            setError("Une modification rendait le projet incohérent : elle a été annulée pour le protéger.");
            return false;
          }
          setSaveState("Échec de sauvegarde");
          setError("Sauvegarde locale impossible. Téléchargez une copie JSON avant de fermer.");
          return false;
        });
      return persistQueue.current;
    },
    [adopt, replace],
  );
  // Another tab saved this project: follow it, unless this one has changes on their way (its own
  // save then finds out, see above).
  useEffect(() => {
    const tabs = listenToOtherTabs((projectId) => {
      persistQueue.current = persistQueue.current
        .then(async (done) => {
          const before = current.current;
          if (before.id !== projectId || before !== lastSaved.current) return done;
          const theirs = await repository.read(projectId);
          if (theirs && current.current === before) adopt(theirs);
          return done;
        })
        .catch(() => true);
    });
    otherTabs.current = tabs;
    return () => {
      tabs.stop();
      otherTabs.current = null;
    };
  }, [adopt]);
  /** After a conflict: keeps one version; the other one goes to the project's history. */
  const resolveConflict = useCallback(
    async (keep: "mine" | "theirs") => {
      const mine = current.current;
      try {
        // The other tab may have gone on since the question was asked.
        const theirs = (await repository.read(mine.id)) ?? conflict;
        if (!theirs) return;
        await repository.keepVersion(keep === "mine" ? theirs : mine, new Date(), true);
        if (keep === "theirs") {
          adopt(theirs);
          return;
        }
        revisions.current.set(mine.id, repository.revisionOf(theirs) ?? "");
        setConflict(null);
        await save(current.current);
      } catch {
        setError("Sauvegarde locale impossible. Téléchargez une copie JSON avant de fermer.");
      }
    },
    [adopt, conflict, save],
  );
  useEffect(() => {
    if (!ready) return;
    if (lastSaved.current === project) {
      setSaveState("Enregistré sur cet appareil");
      return;
    }
    setSaveState("Modifications en cours…");
    const timer = setTimeout(() => void save(project), 450);
    return () => clearTimeout(timer);
  }, [project, ready, save]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (saveState !== "Enregistré sur cet appareil") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saveState]);
  const commit = useCallback(
    (update: Project | ((p: Project) => Project)) => {
      const before = current.current;
      let next: Project;
      try {
        const requested = typeof update === "function" ? update(before) : update;
        next = normalizeLayout(requested, before);
        validatePhysicalLinks(next);
      } catch (error) {
        setError(error instanceof Error ? error.message : "Placement impossible.");
        return false;
      }
      if (next === before) return true;
      history.current.past = [...history.current.past.slice(-59), before];
      history.current.future = [];
      replace({ ...next, updatedAt: new Date().toISOString() });
      setTick((t) => t + 1);
      return true;
    },
    [replace],
  );
  // View navigation is persisted but must not invalidate redo of a graph edit.
  const updateView = useCallback(
    (view: Partial<Project["view"]>) => {
      const before = current.current;
      replace({ ...before, view: { ...before.view, ...view } });
    },
    [replace],
  );
  const undo = useCallback(() => {
    const h = history.current;
    const p = h.past.pop();
    if (p) {
      h.future.push(current.current);
      replace({
        ...p,
        view: { ...p.view, viewport: current.current.view.viewport },
        updatedAt: new Date().toISOString(),
      });
      setTick((t) => t + 1);
    }
  }, [replace]);
  const redo = useCallback(() => {
    const h = history.current;
    const p = h.future.pop();
    if (p) {
      h.past.push(current.current);
      replace({
        ...p,
        view: { ...p.view, viewport: current.current.view.viewport },
        updatedAt: new Date().toISOString(),
      });
      setTick((t) => t + 1);
    }
  }, [replace]);
  const open = useCallback(
    async (p: Project) => {
      if (!(await save(current.current))) return false;
      const revision = repository.revisionOf(p);
      // A project from a file or a new one replaces what is stored under its id, if anything.
      if (revision === undefined) revisions.current.delete(p.id);
      else revisions.current.set(p.id, revision);
      history.current = { past: [], future: [] };
      setConflict(null);
      replace(normalizeLayout(p));
      setTick((t) => t + 1);
      return true;
    },
    [replace, save],
  );
  /**
   * Erases every TopoFlow project, logo and preference of this browser, then opens a blank
   * project. Pending saves finish first, so none can write the old project back afterwards.
   */
  const reset = useCallback(async () => {
    await persistQueue.current.catch(() => {});
    await repository.clearAll();
    for (const key of Object.keys(localStorage)) if (key.startsWith("topoflow-")) localStorage.removeItem(key);
    history.current = { past: [], future: [] };
    revisions.current.clear();
    setConflict(null);
    replace(blankProject());
    setTick((t) => t + 1);
  }, [replace]);
  return {
    project,
    reset,
    commit,
    updateView,
    undo,
    redo,
    open,
    save: () => save(current.current),
    ready,
    saveState,
    error,
    setError,
    conflict: conflict !== null,
    resolveConflict,
    dismissConflict: () => setConflict(null),
    canUndo: tick >= 0 && history.current.past.length > 0,
    canRedo: history.current.future.length > 0,
  };
}

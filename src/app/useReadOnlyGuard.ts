import { useCallback } from "react";
import type { Project } from "../domain/model";

type ProjectChanges = {
  commit: (update: Project | ((p: Project) => Project)) => void;
  updateView: (view: Partial<Project["view"]>) => void;
  undo: () => void;
  redo: () => void;
};

/** The same changes as `useProject`, without effect in read mode: nothing else has to check it. */
export function useReadOnlyGuard(changes: ProjectChanges, readOnly: boolean): ProjectChanges {
  const { commit: commitProject, updateView: updateProjectView, undo: undoProject, redo: redoProject } = changes;
  const commit = useCallback<ProjectChanges["commit"]>(
    (update) => {
      if (!readOnly) commitProject(update);
    },
    [commitProject, readOnly],
  );
  const updateView = useCallback<ProjectChanges["updateView"]>(
    (view) => {
      if (!readOnly) updateProjectView(view);
    },
    [readOnly, updateProjectView],
  );
  const undo = useCallback(() => {
    if (!readOnly) undoProject();
  }, [readOnly, undoProject]);
  const redo = useCallback(() => {
    if (!readOnly) redoProject();
  }, [readOnly, redoProject]);
  return { commit, updateView, undo, redo };
}

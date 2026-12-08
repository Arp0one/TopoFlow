import { useState } from "react";
import { duplicateRackPlacementIds, parseProject, uid, type Project } from "../domain/model";
import { workspaceModuleProject } from "../features/workspace/workspaceData";
import { t } from "../i18n";
import { chooseExistingFile, pickerCancelled } from "../persistence/projectFile";
import { repository, type UnreadableProject } from "../persistence/storage";
import { describeImportError } from "./importErrors";
import type { useProjectFile } from "./useProjectFile";

const MAX_PROJECT_BYTES = 25 * 1024 * 1024;

function refuseOversized(file: File) {
  if (file.size > MAX_PROJECT_BYTES) throw Error("Le projet dépasse la limite de 25 Mo.");
}

/** Every way to reach another project: the local list, a file on the computer, a JSON import. */
export function useProjectOpening({
  readOnly,
  open,
  save,
  attachFile,
  onOpened,
  onListed,
  setError,
  setNotice,
}: {
  readOnly: boolean;
  open: (project: Project) => Promise<boolean>;
  save: () => Promise<boolean>;
  attachFile: ReturnType<typeof useProjectFile>["attach"];
  onOpened: () => void;
  onListed: () => void;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [unreadableProjects, setUnreadableProjects] = useState<UnreadableProject[]>([]);

  const openProject = async (project: Project) => {
    const done = await open(project);
    if (done) onOpened();
    return done;
  };

  const showProjects = async () => {
    try {
      if (!readOnly && !(await save())) return;
      const stored = await repository.list();
      setProjects(stored.projects);
      setUnreadableProjects(stored.unreadable);
      onListed();
    } catch {
      setError("Impossible de charger les projets locaux.");
    }
  };

  /** Opens a project from its file: it keeps its identity and stays saved in that file. */
  const openFromFile = async () => {
    let payload: unknown;
    try {
      const handle = await chooseExistingFile();
      const file = await handle.getFile();
      refuseOversized(file);
      payload = JSON.parse(await file.text());
      const opened = parseProject(payload);
      // Not opened (the current project could not be saved): the file must not be tied to anything.
      if (await openProject(opened)) await attachFile(opened.id, handle, file);
    } catch (err) {
      if (!pickerCancelled(err)) setError(describeImportError(err, payload));
    }
  };

  /** Imports a JSON export as a new copy: the project it came from stays untouched. */
  const importFile = async (file: File) => {
    let payload: unknown;
    try {
      refuseOversized(file);
      const text = await file.text();
      payload = JSON.parse(text);
      const isModule = (payload as { format?: unknown } | null)?.format === "topoflow-module";
      const imported = isModule ? workspaceModuleProject(payload) : parseProject(payload);
      imported.id = uid();
      await openProject(imported);
      // One device sits in one rack: a file listing it twice keeps its last position, and says so.
      const twice = duplicateRackPlacementIds(text).map((id) => imported.devices.find((device) => device.id === id)?.name ?? id);
      setNotice(
        twice.length
          ? `${t("Projet importé dans une nouvelle copie.")} ${t("Placé dans plusieurs baies, corrigé (dernière position gardée) :")} ${twice.join(", ")}.`
          : "Projet importé dans une nouvelle copie.",
      );
    } catch (err) {
      setError(describeImportError(err, payload));
    }
  };

  return { projects, unreadableProjects, showProjects, openProject, openFromFile, importFile };
}

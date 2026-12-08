import { useEffect } from "react";
import { t, type Language } from "../i18n";
import type { Workspace } from "./exportActions";

const WORKSPACE_NAMES: Record<Workspace, string> = {
  topology: "Topologie",
  racks: "Baies",
  plans: "Plans",
  addressing: "Adressage",
};

/** Browser tab: "TopoFlow - <active workspace>", in the current language. */
export function useWorkspaceTitle(workspace: Workspace, language: Language) {
  useEffect(() => {
    document.title = `TopoFlow - ${t(WORKSPACE_NAMES[workspace])}`;
  }, [workspace, language]);
}

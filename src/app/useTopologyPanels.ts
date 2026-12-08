import { useCallback, useState } from "react";
import type { TopologyLayer } from "../domain/physicalView";

/** What is open around the diagram. It lives above the workspace, so it survives a visit to Baies or Plans. */
export function useTopologyPanels() {
  const [inspector, setInspector] = useState(true);
  // On phones the library would cover the whole diagram: start collapsed there.
  const [libraryOpen, setLibraryOpen] = useState(() => !window.matchMedia?.("(max-width: 680px)").matches);
  const [tool, setTool] = useState<"select" | "pan">("select");
  const [layer, setLayer] = useState<TopologyLayer>("logical");
  const showInspector = useCallback(() => setInspector(true), []);
  return { layer, setLayer, inspector, setInspector, showInspector, libraryOpen, setLibraryOpen, tool, setTool };
}

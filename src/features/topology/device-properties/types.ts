import type { Project, Device } from "../../../domain/model";
import type { Selection } from "../selection";

export type DevicePanelProps = {
  p: Project;
  d: Device;
  update: (patch: Partial<Device>) => void;
  commit: (fn: (p: Project) => Project) => void;
  onSelect: (s: Selection) => void;
  setTab: (tab: string) => void;
};

import { catalog } from "../../domain/catalog";
import { defaultDeviceName, type Device, type Port, type Project } from "../../domain/model";
import { CabledPortsError, setPortGroups, type PortGroup } from "../../domain/ports";
import { portPresets } from "../../domain/portPresets";
import { createRackDevice, describeMoved, portCountOf, removeFromRack, updateDevice, updatePort, type NewRackDevice } from "../../domain/rackEditing";
import { fitRackHeights, minRackUnits, mountInRack, rackPlacement, resizeDevice, resizeRack } from "../../domain/racks";
import { t } from "../../i18n";

/** The outcome of an action, shown next to where it was asked. */
export type RackNotice = { refused: boolean; text: string };
const done: RackNotice = { refused: false, text: "" };
const refused = (error: unknown): RackNotice => ({ refused: true, text: t((error as Error).message) });

/**
 * Editing of devices and racks in the Baies workspace. Actions that can be refused try on the
 * project first, so the reason can be reported, then commit the result.
 */
export function useRackEditing(project: Project, commit: (fn: (p: Project) => Project) => void) {
  const racks = project.devices.filter((device) => device.type === "rack");
  const change = (deviceId: string, patch: Partial<Device>) => commit((p) => updateDevice(p, deviceId, patch));
  /** The units equipment out of the racks takes when installed: its stored height, at least what its ports need. */
  const installHeight = (deviceId: string) => {
    const device = project.devices.find((item) => item.id === deviceId);
    return Math.max(rackPlacement(project, deviceId)?.height ?? 1, device ? minRackUnits(device) : 1);
  };
  return {
    installHeight,
    change,
    rename: (deviceId: string, name: string) => change(deviceId, { name, autoNamed: false }),
    renameRack: (rackId: string, name: string) => change(rackId, { name }),
    /** Depth (mm) of a device or of a rack's cabinet; undefined goes back to the usual one. */
    setDepth: (deviceId: string, rackDepth: number | undefined) => change(deviceId, { rackDepth }),
    setInTopology: (deviceId: string, visible: boolean) => change(deviceId, { inTopology: visible ? undefined : false }),
    changePort: (deviceId: string, portId: string, patch: Partial<Port>) => commit((p) => updatePort(p, deviceId, portId, patch)),
    remove: (deviceId: string) => commit((p) => removeFromRack(p, deviceId)),

    changeHeight(deviceId: string, height: number): RackNotice {
      try {
        const { project: next, moved } = resizeDevice(project, deviceId, height);
        commit(() => next);
        if (!moved.length) return done;
        return { refused: false, text: `${t("Équipements décalés pour faire de la place")} : ${describeMoved(next, moved)}.` };
      } catch (error) {
        return refused(error);
      }
    },

    /** `start` 0 means the first free units of the rack. */
    place(deviceId: string, rackId: string, start: number): RackNotice {
      try {
        const height = rackPlacement(project, deviceId)?.height ?? 1;
        commit(() => mountInRack(project, deviceId, rackId, start || undefined, height));
        return done;
      } catch (error) {
        return refused(error);
      }
    },

    /** « Installer »: in the rack and from the unit the person chose. */
    install(deviceId: string, rackId: string, start: number): RackNotice {
      const device = project.devices.find((item) => item.id === deviceId);
      const rack = racks.find((item) => item.id === rackId);
      if (!device || !rack) return { refused: true, text: t("Équipement introuvable.") };
      const height = installHeight(deviceId);
      try {
        commit(() => mountInRack(project, deviceId, rackId, start, height));
        const units = height > 1 ? `U${start + height - 1}–U${start}` : `U${start}`;
        return { refused: false, text: `${device.name} ${t("installé dans")} ${rack.name} (${units}).` };
      } catch (error) {
        return refused(error);
      }
    },

    /** `live`: while typing, only harmless changes apply; moving equipment waits for Enter. */
    changeCapacity(rackId: string, rackUnits: number, live?: boolean): RackNotice {
      try {
        const { project: next, moved } = resizeRack(project, rackId, rackUnits);
        if (live && moved.length)
          return {
            refused: false,
            text: `${t("Appuyez sur Entrée pour passer à")} ${rackUnits}U : ${moved.length} ${t("équipement(s) seront descendus.")}`,
          };
        commit(() => next);
        if (!moved.length) return done;
        return { refused: false, text: `${t("Équipements descendus pour tenir dans")} ${rackUnits}U : ${describeMoved(next, moved)}.` };
      } catch (error) {
        return live ? done : refused(error);
      }
    },

    /** A refusal because of cabled ports names them, so the panel can ask to confirm. */
    changePorts(deviceId: string, groups: PortGroup[], removeCables?: boolean): RackNotice & { cabled?: string[] } {
      try {
        const next = fitRackHeights(setPortGroups(project, deviceId, groups, { removeCables }));
        commit(() => next);
        return done;
      } catch (error) {
        if (error instanceof CabledPortsError) return { refused: true, text: "", cabled: error.ports };
        return refused(error);
      }
    },

    /** Returns the new device, or the reason it could not be created. */
    create(draft: NewRackDevice, rackId: string, start: number): { device?: Device; error: string } {
      if (project.devices.length >= 1000) return { error: t("Limite de 1 000 équipements atteinte.") };
      const max = portPresets[draft.type].max;
      if (portCountOf(draft) > max) return { error: `${t("Ce type d’équipement accepte au plus")} ${max} ${t("ports")}.` };
      const autoNamed = draft.name === defaultDeviceName(project, draft.type, undefined, t(catalog[draft.type].label));
      try {
        const { project: next, device } = createRackDevice(project, draft, rackId, autoNamed, start);
        commit(() => next);
        return { device, error: "" };
      } catch (error) {
        return { error: t((error as Error).message) };
      }
    },
  };
}

export type RackEditing = ReturnType<typeof useRackEditing>;

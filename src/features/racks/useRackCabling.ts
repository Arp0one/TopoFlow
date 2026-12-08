import { useState } from "react";
import type { PhysicalLink, Project } from "../../domain/model";
import {
  addPhysicalLink,
  cableTypesBetween,
  findPort,
  linkOnPort,
  removePhysicalLink,
  setPhysicalLinkType,
  type PortRef,
} from "../../domain/physicalLinks";
import { t } from "../../i18n";

type CableType = PhysicalLink["cableType"];
type PendingCable = { source: PortRef; target: PortRef; options: CableType[]; anchor: DOMRect };

/**
 * Plugging cables between ports: which port is picked, the cable type asked when several fit, and
 * the links selected or hovered in the rack and in the list.
 */
export function useRackCabling(project: Project, commit: (fn: (p: Project) => Project) => void, readOnly: boolean, say: (message: string) => void) {
  const [cableChoice, setCableChoice] = useState<PendingCable | null>(null);
  const [portSelection, setPortSelection] = useState<PortRef | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState("");
  const [hoveredLinkId, setHoveredLinkId] = useState("");
  const [hoveredPort, setHoveredPort] = useState<PortRef | null>(null);
  const [rejectedPort, setRejectedPort] = useState<PortRef | null>(null);

  const plug = (source: PortRef, target: PortRef, cableType: CableType) => {
    setCableChoice(null);
    setPortSelection(null);
    const result = addPhysicalLink(project, source, target, cableType);
    if (!result) {
      say(t("Port de liaison physique introuvable."));
      return;
    }
    commit(() => result.project);
    setSelectedLinkId(result.id);
    say("");
  };

  /**
   * A click on a port: the first click picks it, the second one plugs a cable between the two.
   * The cable type is chosen then: automatic when only one fits, asked in a small menu otherwise.
   */
  const clickPort = (nextPort: PortRef, anchor: DOMRect) => {
    if (readOnly) return;
    setCableChoice(null);
    const occupied = linkOnPort(project, nextPort);
    if (occupied) {
      setSelectedLinkId(occupied.id);
      setPortSelection(null);
      say(t("Ce port est déjà raccordé. La liaison est sélectionnée."));
      return;
    }
    if (!portSelection) {
      setSelectedLinkId("");
      setPortSelection(nextPort);
      say("");
      return;
    }
    if (portSelection.deviceId === nextPort.deviceId) {
      setPortSelection(null);
      say(t("Choisissez un port sur un autre équipement."));
      return;
    }
    const from = findPort(project, portSelection).port;
    const to = findPort(project, nextPort).port;
    if (!from || !to) {
      setPortSelection(null);
      say(t("Port de liaison physique introuvable."));
      return;
    }
    if (project.physicalLinks.length >= 4000) {
      say(t("Limite de 4 000 liaisons physiques atteinte."));
      return;
    }
    const options = cableTypesBetween(from, to);
    if (options.length === 1) {
      plug(portSelection, nextPort, options[0]);
      return;
    }
    if (!options.length) {
      setRejectedPort(nextPort);
      window.setTimeout(() => setRejectedPort(null), 1400);
      say(t("Type de câble incompatible avec les ports sélectionnés."));
      return;
    }
    setCableChoice({ source: portSelection, target: nextPort, options, anchor });
    say(t("Choisissez le type de câble."));
  };

  return {
    cableChoice,
    portSelection,
    selectedLinkId,
    hoveredLinkId,
    hoveredPort,
    rejectedPort,
    setSelectedLinkId,
    setHoveredLinkId,
    setHoveredPort,
    clickPort,
    pickCable: (type: CableType) => {
      if (cableChoice) plug(cableChoice.source, cableChoice.target, type);
    },
    cancelCable: () => {
      setCableChoice(null);
      setPortSelection(null);
      say("");
    },
    /** Forgets the port picked for a cable that was not finished. */
    dropPicked: () => setPortSelection(null),
    unplug: (linkId: string) => {
      commit((p) => removePhysicalLink(p, linkId));
      setSelectedLinkId("");
      setPortSelection(null);
    },
    retype: (linkId: string, type: CableType) => {
      const next = setPhysicalLinkType(project, linkId, type);
      if (next) commit(() => next);
      else say(t("Type de câble incompatible avec les ports sélectionnés."));
    },
  };
}

export type RackCabling = ReturnType<typeof useRackCabling>;

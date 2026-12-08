import { useAutoDismiss } from "../../shared/ui/useAutoDismiss";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Info, X } from "lucide-react";
import type { Device, Project } from "../../domain/model";
import { linkOnPort } from "../../domain/physicalLinks";
import { portLayout, rackCapacity, rackPlacement } from "../../domain/racks";
import { t } from "../../i18n";
import { cableLines } from "./rackBoardCables";
import { RackBoardHeading } from "./RackBoardHeading";
import { RackCablingLayer } from "./RackCablingLayer";
import { RACK_FACE_INSET, RackDeviceFace } from "./RackDeviceFace";
import { RackPortLegend } from "./RackPortLegend";
import { RackPortTooltip } from "./RackPortTooltip";
import { useRackBoardDrop } from "./useRackBoardDrop";
import type { RackCabling } from "./useRackCabling";
import type { RackEditing } from "./useRackEditing";

/** Ports never shrink below ~20 px: a narrow column scrolls sideways instead of squeezing them. */
const MIN_PORT = 20;

export function RackBoard({
  rack,
  project,
  unitSize,
  selectedDeviceId,
  showAllLinks,
  offscreen,
  readOnly,
  cabling,
  editing,
  onDelete,
  onMount,
  onSelectDevice,
}: {
  rack: Device;
  project: Project;
  unitSize: number;
  selectedDeviceId: string;
  showAllLinks: boolean;
  /** Not the active tab: kept rendered off screen so "all racks" exports can still capture it. */
  offscreen: boolean;
  readOnly: boolean;
  cabling: RackCabling;
  editing: RackEditing;
  onDelete: () => void;
  onMount: (deviceId: string, rackId: string, start: number) => void;
  onSelectDevice: (deviceId: string) => void;
}) {
  const { portSelection, rejectedPort, selectedLinkId, hoveredLinkId, hoveredPort } = cabling;
  const capacity = rackCapacity(rack);
  const [capacityNotice, setCapacityNotice] = useState({ refused: false, text: "" });
  const capacityPause = useAutoDismiss(!!capacityNotice.text, capacityNotice.refused ? "error" : "info", capacityNotice, () =>
    setCapacityNotice({ refused: false, text: "" }),
  );
  const boardRef = useRef<HTMLDivElement | null>(null);
  const portElements = useRef(new Map<string, HTMLButtonElement>());
  const [, setLayoutRevision] = useState(0);
  const children = project.devices.filter((device) => rackPlacement(project, device.id)?.rackId === rack.id);
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const observer = new ResizeObserver(() => setLayoutRevision((value) => value + 1));
    observer.observe(board);
    board.querySelectorAll(".rack-installed-device").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [children.length, unitSize, capacity]);
  useEffect(() => setLayoutRevision((value) => value + 1), [project.devices, project.rackPlacements, unitSize]);
  const occupied = children.reduce((sum, device) => sum + (rackPlacement(project, device.id)?.height ?? 1), 0);
  const slots = Array.from({ length: capacity }, (_, index) => capacity - index);
  const widestRow = Math.max(0, ...children.map((device) => portLayout(device.ports).columns));
  const minBoardWidth = widestRow ? RACK_FACE_INSET * 2 + 24 + widestRow * (MIN_PORT + 4) : 0;
  const boardWidth = boardRef.current?.clientWidth ?? 872;
  const boardHeight = boardRef.current?.clientHeight ?? capacity * unitSize;
  const endpoint = (deviceId: string, portId: string) => {
    const element = portElements.current.get(`${deviceId}:${portId}`);
    const board = boardRef.current;
    const placement = rackPlacement(project, deviceId);
    if (!element || !board || !placement || placement.rackId !== rack.id) return undefined;
    const bounds = element.getBoundingClientRect();
    const boardBounds = board.getBoundingClientRect();
    return {
      x: bounds.left + bounds.width / 2 - boardBounds.left - board.clientLeft,
      y: bounds.top + bounds.height / 2 - boardBounds.top - board.clientTop,
      half: bounds.height / 2,
    };
  };
  const visibleLinks = cableLines(project, endpoint, boardWidth);
  const hoveredPortLinkId = hoveredPort ? (linkOnPort(project, hoveredPort)?.id ?? "") : "";
  const activeLinkId = hoveredLinkId || hoveredPortLinkId || selectedLinkId;
  const activeLink = project.physicalLinks.find((link) => link.id === activeLinkId);
  const activeDeviceIds = new Set(activeLink ? [activeLink.sourceDeviceId, activeLink.targetDeviceId] : []);
  // Cables stay hidden unless a port or cable is hovered/selected, or "show all links" is on.
  const displayedLinks = showAllLinks ? visibleLinks : activeLinkId ? visibleLinks.filter(({ link }) => link.id === activeLinkId) : [];
  const { dropRange, clearDropRange, boardHandlers } = useRackBoardDrop({
    project,
    rackId: rack.id,
    capacity,
    unitSize,
    boardRef,
    readOnly,
    onMount,
  });
  return (
    <section
      className={`rack-board ${offscreen ? "is-offscreen" : ""}`}
      data-export-id={`rack:${rack.id}`}
      aria-hidden={offscreen || undefined}
      inert={offscreen || undefined}
    >
      <p id={`rack-move-hint-${rack.id}`} className="sr-only">
        {t("Entrée ouvre les propriétés ; les flèches haut et bas déplacent l’équipement d’une unité U.")}
      </p>
      <RackBoardHeading
        rack={rack}
        occupied={occupied}
        readOnly={readOnly}
        onRename={(name) => editing.renameRack(rack.id, name)}
        onCapacity={(units, live) => editing.changeCapacity(rack.id, units, live)}
        onDepth={(depth) => editing.setDepth(rack.id, depth)}
        onDelete={onDelete}
        onNotice={setCapacityNotice}
      />
      {capacityNotice.text && (
        <p
          className={`rack-capacity-warning ${capacityNotice.refused ? "" : "is-info"}`}
          role={capacityNotice.refused ? "alert" : "status"}
          {...capacityPause}
        >
          {capacityNotice.refused ? <AlertTriangle size={15} aria-hidden="true" /> : <Info size={15} aria-hidden="true" />}
          <span>{capacityNotice.text}</span>
          <button type="button" aria-label={t("Fermer")} onClick={() => setCapacityNotice({ refused: false, text: "" })}>
            <X size={14} />
          </button>
        </p>
      )}
      <div
        className="rack-dropzone"
        onDragOver={(event) => {
          if (readOnly) return;
          if (event.dataTransfer.types.includes("application/topoflow-device")) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
          }
        }}
      >
        <div
          className="rack-unit-board"
          ref={boardRef}
          {...boardHandlers}
          style={{
            gridTemplateRows: `repeat(${capacity}, ${unitSize}px)`,
            height: capacity * unitSize,
            minWidth: minBoardWidth || undefined,
          }}
        >
          <span className="rack-rail rack-rail-left" aria-hidden="true" />
          <span className="rack-rail rack-rail-right" aria-hidden="true" />
          {slots.map((unit) => (
            <div
              key={unit}
              className={`rack-unit-row ${dropRange && unit <= dropRange.top && unit >= dropRange.bottom ? "drop-target" : ""}`}
              data-unit={unit}
            >
              <span>{unit}</span>
              <i />
              <span>{unit}</span>
            </div>
          ))}
          {children.map((device) => (
            <RackDeviceFace
              key={device.id}
              device={device}
              rackId={rack.id}
              project={project}
              capacity={capacity}
              unitSize={unitSize}
              selected={device.id === selectedDeviceId}
              linkFocused={activeDeviceIds.has(device.id)}
              portSelection={portSelection}
              rejectedPort={rejectedPort}
              hoveredPort={hoveredPort}
              selectedLinkId={selectedLinkId}
              activeLinkId={activeLinkId}
              readOnly={readOnly}
              registerPort={(key, element) => {
                if (element) portElements.current.set(key, element);
                else portElements.current.delete(key);
              }}
              onPortClick={cabling.clickPort}
              onPortHover={cabling.setHoveredPort}
              onSelectDevice={onSelectDevice}
              onMount={onMount}
              onRemove={editing.remove}
              onHeight={editing.changeHeight}
              onRenameDevice={editing.rename}
              onNotice={setCapacityNotice}
              onDragFinished={clearDropRange}
            />
          ))}
          {displayedLinks.length > 0 && (
            <RackCablingLayer
              project={project}
              lines={displayedLinks}
              activeLinkId={activeLinkId}
              selectedLinkId={selectedLinkId}
              width={boardWidth}
              height={boardHeight}
              onSelectLink={cabling.setSelectedLinkId}
              onLinkHover={cabling.setHoveredLinkId}
            />
          )}
        </div>
      </div>
      <RackPortLegend />
      <RackPortTooltip
        project={project}
        rackId={rack.id}
        hoveredPort={hoveredPort}
        element={hoveredPort ? portElements.current.get(`${hoveredPort.deviceId}:${hoveredPort.portId}`) : undefined}
      />
    </section>
  );
}

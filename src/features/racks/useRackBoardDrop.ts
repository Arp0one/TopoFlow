import { useState, type DragEvent, type RefObject } from "react";
import type { Project } from "../../domain/model";
import { minRackUnits, rackPlacement } from "../../domain/racks";
import { endRackDrag, rackDrag } from "./rackDrag";

/**
 * Dropping equipment on a rack. Drops are resolved on the whole board (rows and installed faces
 * alike), from the pointer height: a device can be moved by one unit even when the target rows
 * lie under its own face.
 */
export function useRackBoardDrop({
  project,
  rackId,
  capacity,
  unitSize,
  boardRef,
  readOnly,
  onMount,
}: {
  project: Project;
  rackId: string;
  capacity: number;
  unitSize: number;
  boardRef: RefObject<HTMLDivElement | null>;
  readOnly: boolean;
  onMount: (deviceId: string, rackId: string, start: number) => void;
}) {
  /** Units the dragged equipment would cover if dropped now (highlighted rows). */
  const [dropRange, setDropRange] = useState<{ top: number; bottom: number } | null>(null);
  /**
   * Units covered by `deviceId` if dropped at `clientY`. The grabbed unit of an installed device
   * stays under the pointer; equipment from the list is hung by its top unit.
   */
  const dropTarget = (clientY: number, deviceId: string) => {
    const board = boardRef.current;
    const device = project.devices.find((item) => item.id === deviceId);
    if (!board) return undefined;
    const y = clientY - board.getBoundingClientRect().top - board.clientTop;
    const pointed = capacity - Math.floor(y / unitSize);
    const height = device ? Math.max(rackPlacement(project, device.id)?.height ?? 1, minRackUnits(device)) : 1;
    const grab = deviceId === rackDrag.deviceId ? rackDrag.grabbedUnit : 0;
    const top = Math.max(height, Math.min(capacity, pointed + grab));
    return { top, bottom: top - height + 1 };
  };
  const clearDropRange = () => setDropRange(null);
  const boardHandlers = {
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      if (readOnly || !event.dataTransfer.types.includes("application/topoflow-device")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const target = dropTarget(event.clientY, rackDrag.deviceId);
      if (target && (target.top !== dropRange?.top || target.bottom !== dropRange?.bottom)) setDropRange(target);
    },
    onDragLeave: (event: DragEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropRange(null);
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      setDropRange(null);
      if (readOnly) return;
      const id = event.dataTransfer.getData("application/topoflow-device");
      if (!id) return;
      event.preventDefault();
      event.stopPropagation();
      const target = dropTarget(event.clientY, id);
      endRackDrag();
      if (target) onMount(id, rackId, target.bottom);
    },
  };
  return { dropRange, clearDropRange, boardHandlers };
}

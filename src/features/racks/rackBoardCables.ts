import type { PhysicalLink, Project } from "../../domain/model";

/** Where a cable ends on the board: the middle of the port, and half its height. */
type PortPoint = { x: number; y: number; half: number };

/** The path of each cable with at least one end on this board; `boardWidth` bounds the stubs of those leaving it. */
export function cableLines(project: Project, endpoint: (deviceId: string, portId: string) => PortPoint | undefined, boardWidth: number) {
  return project.physicalLinks.flatMap((link: PhysicalLink, index) => {
    // The back of a patch panel does not show on its front.
    let from = link.sourceRear ? undefined : endpoint(link.sourceDeviceId, link.sourcePortId);
    let to = link.targetRear ? undefined : endpoint(link.targetDeviceId, link.targetPortId);
    if (!from && !to) return [];
    // Cables plug into the port edge facing the other end, so port numbers stay readable.
    if (from && to && Math.abs(from.y - to.y) > 1) {
      const down = from.y < to.y ? 1 : -1;
      from = { ...from, y: from.y + down * from.half };
      to = { ...to, y: to.y - down * to.half };
    }
    const pairKey = [link.sourceDeviceId, link.targetDeviceId].sort().join(":");
    const parallelIndex = project.physicalLinks
      .slice(0, index)
      .filter((candidate) => [candidate.sourceDeviceId, candidate.targetDeviceId].sort().join(":") === pairKey).length;
    const bend = (parallelIndex % 2 ? 1 : -1) * (24 + Math.floor(parallelIndex / 2) * 12);
    const path =
      from && to
        ? `M ${from.x} ${from.y} Q ${(from.x + to.x) / 2} ${(from.y + to.y) / 2 + bend} ${to.x} ${to.y}`
        : from
          ? `M ${from.x} ${from.y} Q ${Math.min(boardWidth - 18, from.x + 36)} ${from.y + bend} ${Math.min(boardWidth - 12, from.x + 72)} ${from.y}`
          : `M ${to!.x} ${to!.y} Q ${Math.min(boardWidth - 18, to!.x + 36)} ${to!.y + bend} ${Math.min(boardWidth - 12, to!.x + 72)} ${to!.y}`;
    return [{ link, from, to, path }];
  });
}

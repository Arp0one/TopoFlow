import { memo, useEffect, useRef, useState } from "react";
import { BaseEdge, useReactFlow, type EdgeProps, type Edge } from "@xyflow/react";
import type { Point } from "../../domain/model";
import { endLabelPoints, insertWaypoint, type CableRoute } from "../../domain/routing";

export type CableEnd = "source" | "target";
const WAYPOINT_STEP = 32;
/** As many as the schema accepts. */
const WAYPOINTS_MAX = 12;
type RoutedEdgeData = {
  route?: CableRoute | null;
  /** Traffic moves along the cable (screen only: exports leave it out). */
  animated?: boolean;
  /** Interface and address written at each end ("WAN .2"), when interfaces are shown. */
  ends?: { source?: string; target?: string };
  /** The network written in the label, hidden with the addresses in a customer version. */
  subnet?: string;
  /** Points placed by hand on the cable, and how to change them. */
  waypoints?: Point[];
  onWaypoints?: (waypoints: Point[]) => void;
  /** Moves one end of the cable onto another device (`side` is the connection point dropped on, if any). */
  onReconnect?: (end: CableEnd, nodeId: string, side?: string) => void;
};

/** Device (and connection point, if any) under the pointer, other than the cable's fixed end. */
function dropTarget(x: number, y: number, fixedNode: string) {
  for (const element of document.elementsFromPoint(x, y)) {
    const node = element.closest<HTMLElement>(".react-flow__node");
    if (!node?.dataset.id || node.dataset.id === fixedNode) continue;
    const handle = element.closest<HTMLElement>(".react-flow__handle");
    return { node, handle: handle ?? undefined };
  }
  return undefined;
}

/** A selected cable is drawn over a halo this much wider than its line (and thicker, in CSS). */
const SELECTION_HALO = 9;

export const RoutedEdge = memo(function RoutedEdge({ id, source, target, data, style, selected }: EdgeProps<Edge<RoutedEdgeData>>) {
  const flow = useReactFlow();
  // The moved end follows the pointer; the device under it is highlighted.
  const [drag, setDrag] = useState<{ end: CableEnd; point: Point }>();
  /** The waypoint being moved, shown at the pointer until it is released. */
  const [moving, setMoving] = useState<{ index: number; point: Point }>();
  const highlighted = useRef<HTMLElement[]>([]);
  const clearHighlight = () => {
    highlighted.current.forEach((element) => element.classList.remove("reconnect-target", "connectingto", "valid"));
    highlighted.current = [];
  };
  useEffect(() => clearHighlight, []);
  const route = data?.route;
  if (!route) return null;
  const label = route.label;
  const lineWidth = Number(style?.strokeWidth ?? 2);
  const ends: [CableEnd, Point][] = [
    ["source", route.points[0]],
    ["target", route.points.at(-1)!],
  ];
  const startDrag = (end: CableEnd) => (event: React.PointerEvent) => {
    if (!data?.onReconnect || event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const fixedNode = end === "source" ? target : source;
    const move = (pointer: PointerEvent) => {
      setDrag({ end, point: flow.screenToFlowPosition({ x: pointer.clientX, y: pointer.clientY }) });
      clearHighlight();
      const found = dropTarget(pointer.clientX, pointer.clientY, fixedNode);
      if (!found) return;
      found.node.classList.add("reconnect-target");
      found.handle?.classList.add("connectingto", "valid");
      highlighted.current = [found.node, ...(found.handle ? [found.handle] : [])];
    };
    const up = (pointer: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      clearHighlight();
      setDrag(undefined);
      const found = dropTarget(pointer.clientX, pointer.clientY, fixedNode);
      if (found) data.onReconnect?.(end, found.node.dataset.id!, found.handle?.dataset.handleid);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };
  const waypoints = data?.waypoints ?? [];
  const pointerAt = (event: { clientX: number; clientY: number }) => {
    const { x, y } = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
    // Half a grid square: enough to line cables up by hand.
    return { x: Math.round(x / WAYPOINT_STEP) * WAYPOINT_STEP, y: Math.round(y / WAYPOINT_STEP) * WAYPOINT_STEP };
  };
  const moveWaypoint = (index: number) => (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    let last = waypoints[index];
    const move = (pointer: PointerEvent) => {
      last = pointerAt(pointer);
      setMoving({ index, point: last });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      setMoving(undefined);
      data?.onWaypoints?.(waypoints.map((item, position) => (position === index ? last : item)));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };
  const fixed = drag && (drag.end === "source" ? route.points.at(-1)! : route.points[0]);
  return (
    // A double click on the selected cable adds a point it must pass through.
    <g
      // nopan: without it React Flow also zooms on this double click.
      className={`${drag ? "cable-reconnecting" : ""} ${selected ? "nopan" : ""}`}
      onDoubleClick={(event) => {
        if (!selected || !data?.onWaypoints || waypoints.length >= WAYPOINTS_MAX) return;
        event.stopPropagation();
        data.onWaypoints(insertWaypoint(waypoints, route.points, pointerAt(event)));
      }}
    >
      {selected && <path className="cable-selection" d={route.path} fill="none" style={{ strokeWidth: lineWidth + SELECTION_HALO }} />}
      <BaseEdge id={id} path={route.path} style={{ ...style, "--cable-width": `${lineWidth}px` } as React.CSSProperties} interactionWidth={18} />
      {data?.animated && <path className="cable-pulse" d={route.path} fill="none" style={{ strokeWidth: style?.strokeWidth }} />}
      {drag && fixed && <path className="react-flow__connection-path" d={`M ${fixed.x} ${fixed.y} L ${drag.point.x} ${drag.point.y}`} fill="none" />}
      {/* Ends of the selected cable, at its actual attach points: drag one onto another device. */}
      {selected &&
        data?.onReconnect &&
        ends.map(([end, point]) => (
          <circle
            key={end}
            className={`react-flow__edgeupdater react-flow__edgeupdater-${end} nodrag nopan`}
            cx={drag?.end === end ? drag.point.x : point.x}
            cy={drag?.end === end ? drag.point.y : point.y}
            r={7}
            onPointerDown={startDrag(end)}
          />
        ))}
      {selected &&
        data?.onWaypoints &&
        waypoints.map((point, index) => {
          const shown = moving?.index === index ? moving.point : point;
          return (
            // Dragged with the pointer; the properties panel can bring the automatic route back.
            <rect
              key={index}
              className="cable-waypoint nodrag nopan"
              x={shown.x - 6}
              y={shown.y - 6}
              width={12}
              height={12}
              rx={3}
              onPointerDown={moveWaypoint(index)}
              onDoubleClick={(event) => {
                event.stopPropagation();
                data.onWaypoints?.(waypoints.filter((_, position) => position !== index));
              }}
            />
          );
        })}
      {data.ends &&
        endLabelPoints(route.points).map((point, index) => {
          const text = index ? data.ends?.target : data.ends?.source;
          if (!text) return null;
          const width = text.length * 6.4 + 8;
          return (
            <g key={index} className="cable-end" transform={`translate(${point.x},${point.y})`}>
              <rect x={point.vertical ? 0 : -width / 2} y={-8} width={width} height={16} rx={3} fill="var(--edge-label-bg)" />
              <text
                x={point.vertical ? 4 : 0}
                textAnchor={point.vertical ? "start" : "middle"}
                y={4}
                style={{ fill: "var(--edge-label-text)", fontSize: 10.5, fontFamily: "ui-monospace,monospace" }}
              >
                {text}
              </text>
            </g>
          );
        })}
      {label && (
        <g className="react-flow__edge-textwrapper" transform={`translate(${label.x},${label.y})`}>
          <rect
            className="react-flow__edge-textbg"
            x={-label.width / 2}
            y={-label.height / 2}
            width={label.width}
            height={label.height}
            rx={4}
            fill="var(--edge-label-bg)"
            fillOpacity={0.97}
          />
          <text
            className="react-flow__edge-text"
            textAnchor="middle"
            y={4}
            textLength={label.width - 18}
            lengthAdjust="spacingAndGlyphs"
            style={{
              fill: selected ? "var(--edge-label-selected)" : "var(--edge-label-text)",
              fontSize: 12,
              fontFamily: "ui-monospace,monospace",
            }}
          >
            {data.subnet && label.text.includes(data.subnet)
              ? label.text.split(" · ").map((part, index) => (
                  <tspan key={index} className={part === data.subnet ? "cable-subnet" : undefined}>
                    {index ? ` · ${part}` : part}
                  </tspan>
                ))
              : label.text}
          </text>
        </g>
      )}
    </g>
  );
});

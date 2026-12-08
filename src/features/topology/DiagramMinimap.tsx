import { useEffect, useMemo, useRef } from "react";
import { Panel, useReactFlow, useStore, type ReactFlowState } from "@xyflow/react";
import { internetShape, NODE_SHAPE_BOX, siteShape } from "../../domain/catalog";
import { t } from "../../i18n";

/** Size of the minimap on screen, in pixels. */
const WIDTH = 168;
const HEIGHT = 108;
/** Room left around the diagram inside the minimap, as a share of its size. */
const MARGIN = 0.08;
/** Zoom limits of the canvas, which the minimap's wheel keeps to. */
const MIN_ZOOM = 0.15;
const MAX_ZOOM = 2;
/** Zoom step of one wheel notch over the minimap. */
const WHEEL_STEP = 1.2;

/** Internet and sites are drawn with their own outline, as on the diagram; the rest as cards. */
type Box = { id: string; container: boolean; outline?: string; x: number; y: number; width: number; height: number };
const outlines: Partial<Record<string, string>> = { cloud: internetShape, site: siteShape };

/** A node's size: the one it is given (zones and cards set theirs), else as measured on screen. */
const sizeOf = (given: unknown, measured: number | undefined) => (typeof given === "number" && given > 0 ? given : (measured ?? 0));
const boxesOf = (state: ReactFlowState): Box[] =>
  [...state.nodeLookup.values()]
    .filter((node) => !node.hidden)
    .map((node) => ({
      id: node.id,
      container: node.type === "container",
      outline: outlines[(node.data as { device?: { type: string } }).device?.type ?? ""],
      x: node.internals.positionAbsolute.x,
      y: node.internals.positionAbsolute.y,
      width: sizeOf(node.style?.width ?? node.width, node.measured.width),
      height: sizeOf(node.style?.height ?? node.height, node.measured.height),
    }))
    // A node not measured yet (just recreated) would shrink the frame for a moment.
    .filter((box) => box.width > 0 && box.height > 0);
const sameBoxes = (a: Box[], b: Box[]) =>
  a.length === b.length &&
  a.every((box, index) => {
    const other = b[index];
    return (
      box.id === other.id &&
      box.outline === other.outline &&
      box.x === other.x &&
      box.y === other.y &&
      box.width === other.width &&
      box.height === other.height
    );
  });

/**
 * The minimap. React Flow's own one frames the diagram and the view together at every move:
 * scrolling the diagram away shrank everything in it, the view's frame too, as if the diagram were
 * zoomed. Here it is framed again only when the diagram or the zoom changes; scrolled far, the
 * view's frame is cut at the edge. A click or a drag moves the view there, the wheel zooms.
 */
export function DiagramMinimap() {
  const flow = useReactFlow();
  const boxes = useStore(boxesOf, sameBoxes);
  const [tx, ty, zoom] = useStore((state) => state.transform);
  const paneWidth = useStore((state) => state.width);
  const paneHeight = useStore((state) => state.height);
  const svg = useRef<SVGSVGElement>(null);

  const view = { x: -tx / zoom, y: -ty / zoom, width: paneWidth / zoom, height: paneHeight / zoom };
  // The diagram and the view, widened to the minimap's proportions and centred. Framed again when
  // the diagram or the zoom changes, not while the view is only scrolled.
  const { box, scale } = useMemo(() => {
    const xs = [...boxes.flatMap((item) => [item.x, item.x + item.width]), view.x, view.x + view.width];
    const ys = [...boxes.flatMap((item) => [item.y, item.y + item.height]), view.y, view.y + view.height];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const factor = Math.max(((right - left) * (1 + MARGIN * 2)) / WIDTH, ((bottom - top) * (1 + MARGIN * 2)) / HEIGHT, 1e-6);
    return {
      scale: factor,
      box: {
        width: WIDTH * factor,
        height: HEIGHT * factor,
        x: (left + right) / 2 - (WIDTH * factor) / 2,
        y: (top + bottom) / 2 - (HEIGHT * factor) / 2,
      },
    };
    // The view is read as it is then: scrolling alone must not reframe the minimap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boxes, zoom, paneWidth, paneHeight]);

  // The wheel zooms around the view's centre; a native listener, so the page does not scroll.
  const latest = useRef({ view, zoom });
  latest.current = { view, zoom };
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const { view: shown, zoom: current } = latest.current;
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current * (event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP)));
      void flow.setCenter(shown.x + shown.width / 2, shown.y + shown.height / 2, { zoom: next });
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [flow]);

  /** Centres the view on the point of the minimap under the pointer. */
  const moveTo = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = box.x + ((event.clientX - rect.left) / rect.width) * box.width;
    const y = box.y + ((event.clientY - rect.top) / rect.height) * box.height;
    void flow.setCenter(x, y, { zoom });
  };
  const outer = `M${box.x - box.width},${box.y - box.height}h${box.width * 3}v${box.height * 3}h${-box.width * 3}z`;
  return (
    <Panel position="bottom-right" className="react-flow__minimap nodrag nopan" style={{ width: WIDTH, height: HEIGHT }}>
      <svg
        ref={svg}
        className="react-flow__minimap-svg"
        width={WIDTH}
        height={HEIGHT}
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        role="img"
        aria-label={t("Vue miniature du réseau")}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          moveTo(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) moveTo(event);
        }}
      >
        {boxes.map((node) =>
          node.outline ? (
            <path
              key={node.id}
              className="react-flow__minimap-node"
              d={node.outline}
              transform={`translate(${node.x} ${node.y}) scale(${node.width / NODE_SHAPE_BOX.width} ${node.height / NODE_SHAPE_BOX.height})`}
              // A style, not an attribute: React Flow's stylesheet would win over an attribute.
              style={{ fill: "var(--minimap-node)" }}
            />
          ) : (
            <rect
              key={node.id}
              className="react-flow__minimap-node"
              x={node.x}
              y={node.y}
              width={node.width}
              height={node.height}
              rx={3 * scale}
              style={{ fill: node.container ? "var(--minimap-container)" : "var(--minimap-node)" }}
            />
          ),
        )}
        {/* The panel colour outside the view, the view framed in blue. */}
        <path
          className="react-flow__minimap-mask"
          d={`${outer}M${view.x},${view.y}h${view.width}v${view.height}h${-view.width}z`}
          fillRule="evenodd"
        />
      </svg>
    </Panel>
  );
}

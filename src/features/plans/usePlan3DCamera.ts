import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { clampTilt, planViews } from "../../domain/plan3d";

type Angle = { tilt: number; yaw: number };
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 5;
const clampZoom = (value: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));

/**
 * The camera of the 3D plan: turned with the pointer or the arrow keys, moved with Shift or the
 * other mouse buttons or two fingers on a trackpad, zoomed with the mouse wheel or a pinch. Views
 * are animated here, not with a CSS transition, because the device signs are placed from these values.
 */
export function usePlan3DCamera() {
  const [angle, setAngle] = useState<Angle>(planViews.angle);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{
    x: number;
    y: number;
    tilt: number;
    yaw: number;
    pan: { x: number; y: number };
    panning: boolean;
    moved: boolean;
    id: number;
  } | null>(null);
  const moved = useRef(false);
  const tween = useRef(0);
  useEffect(() => () => cancelAnimationFrame(tween.current), []);
  /** Moves the camera to `target` over 600 ms (instantly when reduced motion is asked). */
  const animateTo = (target: Angle) => {
    cancelAnimationFrame(tween.current);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setAngle(target);
    const from = angle;
    const started = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - started) / 600);
      const e = 1 - (1 - p) ** 3;
      setAngle({ tilt: from.tilt + (target.tilt - from.tilt) * e, yaw: from.yaw + (target.yaw - from.yaw) * e });
      if (p < 1) tween.current = requestAnimationFrame(step);
    };
    tween.current = requestAnimationFrame(step);
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };
  const reset = () => {
    setAngle(planViews.angle);
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };
  const stageHandlers = {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if ((event.target as HTMLElement).closest(".plan3d-toolbar")) return;
      cancelAnimationFrame(tween.current);
      drag.current = {
        x: event.clientX,
        y: event.clientY,
        ...angle,
        pan,
        // Shift, the right or the middle button pan instead of turning.
        panning: event.shiftKey || event.button !== 0,
        moved: false,
        id: event.pointerId,
      };
      moved.current = false;
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      const start = drag.current;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!start.moved && Math.hypot(dx, dy) < 5) return;
      if (!start.moved) {
        start.moved = moved.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
      }
      if (start.panning) setPan({ x: start.pan.x + dx, y: start.pan.y + dy });
      else setAngle({ yaw: start.yaw + dx * 0.35, tilt: clampTilt(start.tilt - dy * 0.3) });
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      const turns: Record<string, [number, number]> = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
      const turn = turns[event.key];
      if (turn) {
        event.preventDefault();
        setAngle((value) => ({ yaw: value.yaw + turn[0], tilt: clampTilt(value.tilt + turn[1]) }));
      }
      if (event.key === "+" || event.key === "=") setZoom((value) => Math.min(MAX_ZOOM, value * 1.15));
      if (event.key === "-") setZoom((value) => Math.max(MIN_ZOOM, value / 1.15));
    },
  };
  /**
   * A wheel event, from a mouse or a trackpad (attached without `passive`, so the page neither
   * scrolls nor zooms). A pinch comes with Ctrl and zooms; a mouse wheel, by lines or by whole
   * steps without sideways move, zooms; two fingers on a trackpad move the view, like a page.
   */
  const wheel = (event: WheelEvent) => {
    event.preventDefault();
    cancelAnimationFrame(tween.current);
    if (event.ctrlKey) {
      setZoom((value) => clampZoom(value * Math.exp(-event.deltaY * 0.01)));
      return;
    }
    const mouseWheel = event.deltaMode !== 0 || (event.deltaX === 0 && Math.abs(event.deltaY) >= 50 && Number.isInteger(event.deltaY));
    if (mouseWheel) setZoom((value) => clampZoom(value * (event.deltaY < 0 ? 1.1 : 1 / 1.1)));
    else setPan((value) => ({ x: value.x - event.deltaX, y: value.y - event.deltaY }));
  };
  return {
    angle,
    zoom,
    pan,
    wheel,
    dragging,
    /** The last press turned or moved the view: it was not a click. */
    moved,
    animateTo,
    reset,
    zoomIn: () => setZoom((value) => Math.min(MAX_ZOOM, value * 1.2)),
    zoomOut: () => setZoom((value) => Math.max(MIN_ZOOM, value / 1.2)),
    stageHandlers,
  };
}

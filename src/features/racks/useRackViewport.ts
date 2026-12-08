import { useEffect, useRef } from "react";
import type { Project } from "../../domain/model";
import { rackPlacement } from "../../domain/racks";

/**
 * Scrolls the nearest vertical scroller so `element` sits in its middle. Unlike scrollIntoView it
 * never scrolls a wide rack sideways, which would hide its U numbers.
 */
function scrollToCenter(element: Element) {
  let scroller = element.parentElement;
  while (scroller && !(/auto|scroll/.test(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight))
    scroller = scroller.parentElement;
  const target = scroller ?? document.scrollingElement ?? document.documentElement;
  const box = element.getBoundingClientRect();
  const frame = scroller ? scroller.getBoundingClientRect() : { top: 0, height: window.innerHeight };
  target.scrollBy({ top: box.top + box.height / 2 - (frame.top + frame.height / 2), behavior: "smooth" });
}

/**
 * What moves the view of the racks by itself: opening on the equipment, following the selection,
 * and Escape, which ends the selection.
 */
export function useRackViewport({
  project,
  selectedDeviceId,
  activeRackId,
  setActiveRackId,
  escapeBlocked,
  onEscape: endSelection,
}: {
  project: Project;
  selectedDeviceId: string;
  activeRackId: string | undefined;
  setActiveRackId: (id: string) => void;
  /** Escape belongs to the cable choice open on top of the racks. */
  escapeBlocked: boolean;
  onEscape: () => void;
}) {
  const mainRef = useRef<HTMLElement>(null);
  // Units are numbered bottom-up, so equipment usually sits below the fold:
  // on opening, bring the highest mounted device into view instead of empty top units.
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const frame = requestAnimationFrame(() => {
      const devices = [...main.querySelectorAll<HTMLElement>(".rack-installed-device")];
      if (!devices.length) return;
      const area = main.getBoundingClientRect();
      const top = Math.min(...devices.map((device) => device.getBoundingClientRect().top));
      if (top > area.bottom - 80) main.scrollTop += top - area.top - 160;
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  // Registered once and reading the latest state through a ref: re-registering on every render
  // made the listener miss an Escape whose earlier handlers had already triggered a render.
  const onEscapeRef = useRef<(event: KeyboardEvent) => void>(() => {});
  onEscapeRef.current = (event) => {
    if (event.key !== "Escape" || escapeBlocked || document.querySelector('dialog[open], [role="dialog"]')) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest?.("input, textarea, select")) return;
    endSelection();
  };
  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => onEscapeRef.current(event);
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, []);
  // Bring the selected equipment into view in its rack (racks fill from U1, below the fold).
  useEffect(() => {
    if (!selectedDeviceId) return;
    const placement = rackPlacement(project, selectedDeviceId);
    if (placement && placement.rackId !== activeRackId) setActiveRackId(placement.rackId);
    const frame = requestAnimationFrame(() => {
      const face = mainRef.current?.querySelector(`[data-device-id="${CSS.escape(selectedDeviceId)}"]`);
      if (face) scrollToCenter(face);
    });
    return () => cancelAnimationFrame(frame);
    // Only when another device is selected or devices move: following every edit of the project
    // (or a change of rack by the user) would keep scrolling the view back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDeviceId, project.rackPlacements]);
  /** Brings the first of these devices shown in the open rack into view. */
  const revealInRack = (deviceIds: (string | undefined)[]) => {
    const face = deviceIds
      .map((deviceId) => mainRef.current?.querySelector(`.rack-board:not(.is-offscreen) [data-device-id="${CSS.escape(deviceId ?? "")}"]`))
      .find(Boolean);
    if (face) scrollToCenter(face);
  };
  return { mainRef, revealInRack };
}

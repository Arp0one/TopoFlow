import data from "./rackPorts.json";

/**
 * The patch panel and the core switch of the home page answer as in the app: pointing at a port lights it up,
 * shows its cord when it goes to the other device, and says what it leads to. The ports and their cables are
 * those of the demo project (rackPorts.json, written by scripts/landing-captures.mjs). Port 1 of the panel,
 * the one the page follows, is shown the rest of the time.
 */
type End = { name: string; port: number };
type Ends = { front?: End; rear?: End };
type Face = "panel" | "switch";
const SVG = "http://www.w3.org/2000/svg";

export function livePorts() {
  const faces = document.querySelector<HTMLElement>(".faces");
  const devices = faces?.querySelector<HTMLElement>(".devices");
  const tip = faces?.querySelector<HTMLElement>(".tip");
  if (!faces || !devices || !tip) return;
  const cables: Record<Face, Ends[]> = document.documentElement.lang === "en" ? data.en : data.fr;
  const { empty = "", ahead = "", linked = "", panel = "", switch: core = "" } = tip.dataset;
  const faceNames: Record<Face, string> = { panel, switch: core };
  const [title, side, front, back, rear] = ["dt", ".front-side", ".front", ".back", ".rear"].map((part) => tip.querySelector<HTMLElement>(part)!);
  const written = (end?: End) => (end ? `${end.name}, port ${end.port}` : empty);

  const drawing = document.createElementNS(SVG, "svg");
  drawing.setAttribute("class", "cord-layer");
  drawing.setAttribute("viewBox", `0 0 ${data.width} ${data.height}`);
  drawing.setAttribute("aria-hidden", "true");
  drawing.innerHTML = '<path class="halo" /><path class="cord-edge" /><path class="cord" /><rect class="ring" rx="5" /><rect class="ring" rx="5" />';
  devices.append(drawing);
  const cords = [...drawing.querySelectorAll("path")];
  const rings = [...drawing.querySelectorAll("rect")];
  const ring = (target: SVGRectElement, box?: number[]) => {
    target.style.display = box ? "" : "none";
    if (!box) return;
    const [x, y, width, height] = box;
    for (const [name, value] of Object.entries({ x: x - 2.5, y: y - 2.5, width: width + 5, height: height + 5 }))
      target.setAttribute(name, String(value));
  };

  const buttons: Record<Face, HTMLButtonElement[]> = { panel: [], switch: [] };
  const show = (face: Face, index: number) => {
    const ends = cables[face][index];
    title.textContent = `${faceNames[face]}, port ${index + 1}`;
    // A patch panel has a front and a rear; a switch port, one cable.
    side.textContent = face === "panel" ? ahead : ends.front ? linked : "";
    front.textContent = written(ends.front);
    back.hidden = face !== "panel";
    rear.textContent = written(ends.rear);

    const box = data[face][index];
    const otherFace: Face = face === "panel" ? "switch" : "panel";
    const other = ends.front?.name === faceNames[otherFace] ? data[otherFace][ends.front.port - 1] : undefined;
    ring(rings[0], box);
    ring(rings[1], other);
    let path = "";
    if (other) {
      const [above, below] = face === "panel" ? [box, other] : [other, box];
      const start = { x: above[0] + above[2] / 2, y: above[1] + above[3] };
      const end = { x: below[0] + below[2] / 2, y: below[1] };
      const middle = (start.y + end.y) / 2;
      path = `M${start.x} ${start.y}C${start.x} ${middle} ${end.x} ${middle} ${end.x} ${end.y}`;
    }
    for (const cord of cords) cord.setAttribute("d", path);
    // The note stands between the two devices, right of the cord, as long as there is room.
    const place = Math.max(box[0] + box[2] / 2, other ? other[0] + other[2] / 2 : 0) / data.width;
    tip.style.setProperty("--at", `${(Math.min(place, 0.6) * 100).toFixed(1)}%`);
    buttons[face].forEach((button, position) => (button.tabIndex = position === index ? 0 : -1));
  };

  for (const face of ["panel", "switch"] as const) {
    buttons[face] = data[face].map(([x, y, width, height], index) => {
      const button = document.createElement("button");
      const { front: before, rear: behind } = cables[face][index];
      button.type = "button";
      button.className = `live-port of-${face}`;
      button.setAttribute(
        "aria-label",
        [`${faceNames[face]}, port ${index + 1}`, ...[before, behind].filter((end) => !!end).map(written)].join(" → "),
      );
      // Half of the gap between two ports goes to each, so that the pointer never falls between them.
      const [besides, above] = face === "panel" ? [2.3, 8] : [2.4, 2];
      button.style.left = `${((x - besides) / data.width) * 100}%`;
      button.style.top = `${((y - above) / data.height) * 100}%`;
      button.style.width = `${((width + 2 * besides) / data.width) * 100}%`;
      button.style.height = `${((height + 2 * above) / data.height) * 100}%`;
      for (const type of ["pointerenter", "focus", "click"]) button.addEventListener(type, () => show(face, index));
      // One stop for each device: the arrows go from port to port.
      button.addEventListener("keydown", (event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const all = buttons[face];
        all[(index + step + all.length) % all.length].focus();
      });
      devices.append(button);
      return button;
    });
    show(face, 0);
  }
  const rest = () => show("panel", 0);
  faces.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") rest();
  });
  rest();
}

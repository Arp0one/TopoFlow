/**
 * The cable of the home page: it leaves the rack of the first screen, goes behind port 1 of the patch panel,
 * then down to the access point of the plan; from there on it is radio, a dotted line to the access point's
 * address. Its route is made of straight runs and rounded corners, like the cables of the app, from where
 * the things stand on the page; it is drawn as the page is scrolled, and what it reaches comes to life.
 */
type Point = { x: number; y: number };
const SVG = "http://www.w3.org/2000/svg";
const CORNER = 24;
/** Part of the window's height down to which the cable is drawn. */
const REACH = 0.66;
/** Below this width, texts take the whole page and the cable keeps to the margin (as in landing.css). */
const NARROW = 900;

/** The points joined by straight lines, with rounded corners. */
function rounded(points: Point[]) {
  let path = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [before, at, after] = [points[i - 1], points[i], points[i + 1]];
    const towards = (to: Point) => {
      const length = Math.hypot(to.x - at.x, to.y - at.y) || 1;
      const radius = Math.min(CORNER, length / 2);
      return `${at.x + ((to.x - at.x) / length) * radius} ${at.y + ((to.y - at.y) / length) * radius}`;
    };
    path += `L${towards(before)}Q${at.x} ${at.y} ${towards(after)}`;
  }
  const end = points[points.length - 1];
  return `${path}L${end.x} ${end.y}`;
}

const element = (name: string, attributes: Record<string, string>, parent: Element) => {
  const made = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value);
  parent.append(made);
  return made;
};

export function followCable() {
  const story = document.querySelector<HTMLElement>(".story");
  if (!story) return;
  const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  const [rack, hint, port, faces, spot, floor, sheet, row] = [
    ".turn",
    ".turn label span",
    ".port",
    ".faces",
    ".spot",
    ".floor",
    ".sheet",
    ".found",
  ].map(find);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const drawing = document.createElementNS(SVG, "svg");
  drawing.classList.add("cable");
  drawing.setAttribute("aria-hidden", "true");
  story.prepend(drawing);
  const cords = ["edge", "core", "shine"].map((name) => element("path", { class: name }, drawing) as SVGPathElement);
  // A dotted line cannot be drawn little by little by its dashes: a mask of the same route uncovers it.
  const mask = element("mask", { id: "air", maskUnits: "userSpaceOnUse" }, drawing);
  const uncover = element("path", { stroke: "#fff", "stroke-width": "12" }, mask) as SVGPathElement;
  uncover.style.stroke = "#fff";
  uncover.style.strokeWidth = "12";
  const air = element("path", { class: "air", mask: "url(#air)" }, drawing) as SVGPathElement;
  // The RJ45 plug at the end of the cable, pointing to the right at rest.
  const plug = element("g", { class: "tip-plug" }, drawing) as SVGGElement;
  element("rect", { x: "-4", y: "-6", width: "10", height: "12", rx: "2", fill: "#1d8234" }, plug);
  element("rect", { x: "5", y: "-9", width: "20", height: "18", rx: "2.5", fill: "#dfe7ee", stroke: "#8fa2b3" }, plug);
  element("path", { d: "M18 -5h5M18 -1.7h5M18 1.7h5M18 5h5", style: "stroke:#d9a520;stroke-width:1.6" }, plug);

  let cordLength = 0;
  let airLength = 0;
  let atPort = 0;
  /** For each 8 px of a route, how far down the page it has gone. */
  let cordDepths: number[] = [];
  let airDepths: number[] = [];
  const STEP = 8;
  const depths = (path: SVGPathElement, length: number) =>
    Array.from({ length: Math.ceil(length / STEP) + 1 }, (_, i) => path.getPointAtLength(i * STEP).y);
  const lengthDownTo = (list: number[], depth: number) => {
    let last = -1;
    for (let i = 0; i < list.length; i++)
      if (list[i] <= depth) last = i;
      else break;
    return Math.max(0, last) * STEP;
  };

  let drawnCord = 0;
  let drawnAir = 0;
  const reached = (section: string) => find(section).classList.remove("is-waiting");
  const draw = () => {
    for (const path of cords) path.style.strokeDashoffset = String(cordLength - drawnCord);
    uncover.style.strokeDashoffset = String(airLength - drawnAir);
    const tip = cords[0].getPointAtLength(drawnCord);
    const back = cords[0].getPointAtLength(Math.max(0, drawnCord - 6));
    plug.setAttribute("transform", `translate(${tip.x} ${tip.y}) rotate(${(Math.atan2(tip.y - back.y, tip.x - back.x) * 180) / Math.PI || 90})`);
    plug.style.opacity = drawnCord > 30 && drawnCord < cordLength - 20 ? "1" : "0";
    if (drawnCord >= atPort - 10) reached("#baies");
    if (drawnCord >= cordLength - 10) reached("#plans");
    if (drawnAir >= airLength - 10) reached("#adressage");
  };

  const measure = () => {
    const origin = story.getBoundingClientRect();
    const box = (item: HTMLElement) => {
      const { left, top, right, bottom } = item.getBoundingClientRect();
      return {
        left: left - origin.left,
        top: top - origin.top,
        right: right - origin.left,
        bottom: bottom - origin.top,
        x: (left + right) / 2 - origin.left,
        y: (top + bottom) / 2 - origin.top,
      };
    };
    const [from, text, at, devices, ap, plan, table, line] = [rack, hint, port, faces, spot, floor, sheet, row].map(box);
    const narrow = innerWidth <= NARROW;
    const margin = 14;
    const portPoint = { x: at.left, y: at.top };
    const apPoint = { x: ap.left, y: ap.top };
    const between = narrow ? plan.top - 6 : devices.bottom + 78;
    // Out of the rack, behind the panel at port 1, out again on its left, then over to the access point.
    const foot = from.left + (from.right - from.left) * (narrow ? 0.36 : 0.42);
    const start = narrow
      ? [
          { x: foot, y: -60 },
          { x: foot, y: 50 },
          { x: margin, y: 50 },
        ]
      : [{ x: Math.min(foot, text.left - 70), y: -60 }];
    const left = narrow ? margin : devices.left - 14;
    const cord = [
      ...start,
      ...(narrow
        ? [{ x: margin, y: portPoint.y }]
        : [
            { x: start[0].x, y: 100 },
            { x: portPoint.x, y: 100 },
          ]),
      portPoint,
      ...(narrow ? [{ x: margin + 1, y: portPoint.y + 1 }] : [{ x: left, y: portPoint.y }]),
      { x: left, y: between },
      { x: apPoint.x, y: between },
      apPoint,
    ];
    // Straight down when the access point already stands just right of the table.
    const aside = table.right + 44;
    const side = narrow ? margin : Math.abs(apPoint.x - aside) < 2 * CORNER && apPoint.x > table.right + CORNER ? apPoint.x : aside;
    const below = plan.bottom + (narrow ? 6 : 10);
    const radio = [
      apPoint,
      { x: apPoint.x, y: below },
      { x: side, y: below },
      { x: side, y: line.y },
      { x: narrow ? table.left : table.right + 6, y: line.y },
    ];

    const part = cordLength ? drawnCord / cordLength : 0;
    const airPart = airLength ? drawnAir / airLength : 0;
    for (const path of cords) path.setAttribute("d", rounded(cord));
    for (const path of [air, uncover]) path.setAttribute("d", rounded(radio));
    for (const [key, value] of Object.entries({ x: "0", y: "0", width: String(origin.width), height: String(origin.height) }))
      mask.setAttribute(key, value);
    cordLength = cords[0].getTotalLength();
    airLength = air.getTotalLength();
    cordDepths = depths(cords[0], cordLength);
    airDepths = depths(air, airLength);
    // Port 1: where the route comes closest to it (its corner there is rounded).
    let closest = Infinity;
    for (let length = 0; length < cordLength; length += STEP) {
      const point = cords[0].getPointAtLength(length);
      const distance = Math.hypot(point.x - portPoint.x, point.y - portPoint.y);
      if (distance < closest) [closest, atPort] = [distance, length];
    }
    for (const path of cords) path.style.strokeDasharray = String(cordLength);
    uncover.style.strokeDasharray = String(airLength);
    drawnCord = still ? cordLength : part * cordLength;
    drawnAir = still ? airLength : airPart * airLength;
    draw();
  };

  if (!still) for (const section of story.querySelectorAll("section")) section.classList.add("is-waiting");
  measure();
  new ResizeObserver(measure).observe(story);
  if (still) return;

  // The cable moves towards where the page is read, a little behind the scrolling; it never goes back.
  let running = false;
  const follow = () => {
    const depth = innerHeight * REACH - story.getBoundingClientRect().top;
    const cordGoal = Math.max(drawnCord, depth >= cordDepths[cordDepths.length - 1] ? cordLength : lengthDownTo(cordDepths, depth));
    const cordDone = drawnCord >= cordLength - 1;
    const airGoal = cordDone ? Math.max(drawnAir, depth >= airDepths[airDepths.length - 1] ? airLength : lengthDownTo(airDepths, depth)) : 0;
    const closer = (now: number, goal: number) => (goal - now < 1 ? goal : now + Math.max(1, (goal - now) * 0.09));
    drawnCord = closer(drawnCord, cordGoal);
    drawnAir = closer(drawnAir, airGoal);
    draw();
    running = drawnCord < cordGoal || drawnAir < airGoal || (!cordDone && drawnCord >= cordLength - 1);
    if (running) requestAnimationFrame(follow);
  };
  const wake = () => {
    if (running) return;
    running = true;
    requestAnimationFrame(follow);
  };
  addEventListener("scroll", wake, { passive: true });
  wake();

  // The last section has its own cable, which is pulled out when it comes into view.
  const last = find("#donnees");
  const arriving = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      arriving.disconnect();
      setTimeout(() => reached("#donnees"), 500);
    },
    { threshold: 0.6 },
  );
  arriving.observe(last);
}

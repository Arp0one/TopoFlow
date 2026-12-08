import { followCable } from "./cable";
import { livePorts } from "./ports";

/** Same language as the app: the one chosen there, else the browser's. Search robots stay on the page they asked for. */
const switcher = document.querySelector<HTMLAnchorElement>("[data-other-language]");
// Asked for with /fr, which leads here: French is then the language chosen.
const askedFrench = location.search === "?fr";
if (askedFrench) {
  history.replaceState(null, "", location.pathname);
  try {
    localStorage.setItem("topoflow-language", "fr");
  } catch {
    /* This page still stays in French. */
  }
}
const stored = (() => {
  try {
    return localStorage.getItem("topoflow-language");
  } catch {
    return null;
  }
})();
const browserLanguage = () =>
  (navigator.languages?.length ? navigator.languages : [navigator.language])
    .map((tag) => tag.slice(0, 2).toLowerCase())
    .find((code) => code === "fr" || code === "en") ?? "en";
const robot = /bot|crawl|spider|slurp/i.test(navigator.userAgent);
if (switcher && !robot && !askedFrench && (stored ?? browserLanguage()) === switcher.dataset.otherLanguage) location.replace(switcher.href);
for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-other-language]"))
  link.addEventListener("click", () => {
    try {
      localStorage.setItem("topoflow-language", link.dataset.otherLanguage ?? "en");
    } catch {
      /* The link still opens the other page. */
    }
  });

/** The theme is set before the page is drawn (public/landing/theme.js) and shared with the app. */
document.querySelector(".theme")?.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("topoflow-theme", theme);
  } catch {
    /* The choice lasts for this visit only. */
  }
});

/**
 * The rack that turns: one picture per angle, shown by the slider, by dragging the rack sideways,
 * and once on arrival. The other angles load after the page, so the first one comes up alone.
 */
const turn = document.querySelector<HTMLElement>(".turn");
const rack = turn?.querySelector("img");
const slider = turn?.querySelector("input");
if (turn && rack && slider) {
  const frames = Array.from({ length: Number(turn.dataset.count) }, (_, index) => `${turn.dataset.frames}${String(index).padStart(2, "0")}.webp`);
  const last = frames.length - 1;
  const pictures: HTMLImageElement[] = [];
  /** The picture at rest is sharper: it is used again whenever the rack comes back to it and stops. */
  const sharp = { source: rack.src, frame: Number(slider.value) };
  const show = (frame: number, moving = true) => {
    const index = Math.max(0, Math.min(last, Math.round(frame)));
    slider.value = String(index);
    rack.src = !moving && index === sharp.frame ? sharp.source : frames[index];
  };
  let touched = false;
  slider.addEventListener("input", () => {
    touched = true;
    show(Number(slider.value), false);
  });

  /** Pixels of drag for one more angle. */
  const DRAG_STEP = 26;
  let grabbed: { x: number; frame: number } | undefined;
  rack.addEventListener("pointerdown", (event) => {
    touched = true;
    grabbed = { x: event.clientX, frame: Number(slider.value) };
    rack.setPointerCapture(event.pointerId);
  });
  rack.addEventListener("pointermove", (event) => {
    if (grabbed) show(grabbed.frame + (event.clientX - grabbed.x) / DRAG_STEP);
  });
  for (const end of ["pointerup", "pointercancel"] as const)
    rack.addEventListener(end, () => {
      grabbed = undefined;
      show(Number(slider.value), false);
    });

  /** One slow turn to the front and back, so the rack is seen to move; the first touch stops it. */
  const introduce = () => {
    if (touched || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rest = Number(slider.value);
    const started = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - started) / 2600);
      if (touched) return;
      show(rest - Math.sin(progress * Math.PI) * 6);
      if (progress < 1) requestAnimationFrame(step);
      else show(rest, false);
    };
    requestAnimationFrame(step);
  };
  const load = async () => {
    for (const source of frames) {
      const picture = new Image();
      picture.src = source;
      pictures.push(picture);
    }
    await Promise.allSettled(pictures.map((picture) => picture.decode()));
    introduce();
  };
  if (document.readyState === "complete") void load();
  else addEventListener("load", () => void load(), { once: true });
}

/** The menu shows which section is being read. */
const links = [...document.querySelectorAll<HTMLAnchorElement>(".top nav a")];
const reading = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const link = links.find((item) => item.hash === `#${entry.target.id}`);
      if (entry.isIntersecting) link?.setAttribute("aria-current", "true");
      else link?.removeAttribute("aria-current");
    }
  },
  // The line at 40 % of the window.
  { rootMargin: "-40% 0px -60% 0px" },
);
for (const link of links) {
  const section = document.querySelector(link.hash);
  if (section) reading.observe(section);
}

livePorts();
followCable();

/** The star of the header lights up each time the reader goes down to a new section of the home page. */
const repository = document.querySelector(".repo");
const STAR_MS = 1800;
let starTimer = 0;
let lastScroll = scrollY;
const starring = new IntersectionObserver(
  (entries) => {
    const down = scrollY > lastScroll;
    lastScroll = scrollY;
    if (!repository || !down || !entries.some((entry) => entry.isIntersecting)) return;
    clearTimeout(starTimer);
    repository.classList.remove("is-starring");
    // Two frames, so that the animation starts again even if it was still on.
    requestAnimationFrame(() => requestAnimationFrame(() => repository.classList.add("is-starring")));
    starTimer = window.setTimeout(() => repository.classList.remove("is-starring"), STAR_MS);
  },
  { rootMargin: "-45% 0px -55% 0px" },
);
for (const section of document.querySelectorAll(".story > section")) starring.observe(section);

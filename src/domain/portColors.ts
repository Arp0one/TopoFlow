import type { PortSpeed } from "./ports";

/** Connected port colours by speed, the same in both themes (fill, border). */
export const portSpeedPalette: Record<PortSpeed, { fill: string; edge: string }> = {
  "100m": { fill: "#e6f527", edge: "#f2ff14" },
  "1g": { fill: "#27f53c", edge: "#14ff2d" },
  mgig: { fill: "#27e5f5", edge: "#14f0ff" },
  "10g": { fill: "#b027f5", edge: "#be14ff" },
  "25g": { fill: "#f527c8", edge: "#ff14d0" },
  "40g": { fill: "#f59a27", edge: "#ff9214" },
};

const speedOrder: PortSpeed[] = ["100m", "1g", "mgig", "10g", "25g", "40g"];
/** Speed of a link: the slower of its two ports (unknown ends are ignored; 1G by default). */
export function linkSpeed(...speeds: (PortSpeed | undefined)[]): PortSpeed {
  const known = speeds.filter((speed): speed is PortSpeed => !!speed);
  return known.length ? known.reduce((slow, speed) => (speedOrder.indexOf(speed) < speedOrder.indexOf(slow) ? speed : slow)) : "1g";
}

/**
 * Patch cord jackets by link speed: the hue of the port colours (yellow 100M, green 1G, cyan
 * 2.5/5G, violet 10G, pink 25G, orange 40G), in the matt tones of real cords rather than the
 * bright port lights, for the cables of the rack views (2D and 3D).
 */
export const cordPalette: Record<PortSpeed, string> = {
  "100m": "#e0c345",
  "1g": "#4bb65f",
  mgig: "#36b4ca",
  "10g": "#9363d6",
  "25g": "#d25ea3",
  "40g": "#e68c3a",
};

/** A cable drawn in its link's speed colour, outlined by a dark version of the same hue. */
export const cableColors = (speed: PortSpeed) => ({
  stroke: cordPalette[speed],
  outline: darken(cordPalette[speed], 0.5),
});

/** Dark text used on light fills. */
const DARK_PORT_TEXT = "#0b1f14";

const channels = (hex: string) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** Dark or white, whichever reads best on `fill` (at least 4.5:1 for this palette). */
export const readableText = (fill: string) => (contrast(fill, DARK_PORT_TEXT) >= contrast(fill, "#ffffff") ? DARK_PORT_TEXT : "#ffffff");

/** `hex` darkened by `amount` (0.15 = 15 % darker). */
const darken = (hex: string, amount: number) =>
  `#${channels(hex)
    .map((value) =>
      Math.round(value * (1 - amount))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/**
 * Colours applied to the rack workspace as CSS variables. On the light theme a border too pale
 * against white (below 2:1) is darkened by 15 %; fills never change.
 */
export function portSpeedVariables(dark: boolean) {
  const variables: Record<string, string> = {};
  for (const [speed, { fill, edge }] of Object.entries(portSpeedPalette)) {
    variables[`--speed-${speed}`] = fill;
    variables[`--speed-${speed}-edge`] = !dark && contrast(edge, "#ffffff") < 2 ? darken(edge, 0.15) : edge;
    variables[`--speed-${speed}-text`] = readableText(fill);
  }
  return variables;
}

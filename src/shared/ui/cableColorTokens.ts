import type { cableColors } from "../../domain/catalog";

/** Theme tokens of the default link colours (same as the canvas): the legend on screen, and exports. */
export const cableColorTokens: Record<keyof typeof cableColors, string> = {
  "RJ45 cuivre": "--cable-ethernet",
  "Fibre multimode": "--cable-multimode",
  "Fibre monomode": "--cable-fibre",
  "DAC / Twinax": "--cable-dac",
  AOC: "--cable-aoc",
  "SAS cuivre": "--cable-sas",
  "VPN site-à-site": "--cable-vpn",
  "Liaison radio": "--cable-radio",
};

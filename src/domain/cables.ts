/** The cables TopoFlow knows, on the diagram as in the racks. */
export const physicalCableTypes = ["RJ45 cuivre", "Fibre multimode", "Fibre monomode", "DAC / Twinax", "AOC", "SAS cuivre"] as const;

export type PhysicalCableType = (typeof physicalCableTypes)[number];

const cableLabels: Record<PhysicalCableType, string> = {
  "RJ45 cuivre": "RJ45 cuivre",
  "Fibre multimode": "Fibre multimode (LC/LC)",
  "Fibre monomode": "Fibre monomode (LC/LC)",
  "DAC / Twinax": "DAC / Twinax (SFP, QSFP)",
  AOC: "AOC (SFP, QSFP)",
  "SAS cuivre": "SAS cuivre (Mini-SAS HD)",
};
const shortLabels: Record<PhysicalCableType, string> = {
  "RJ45 cuivre": "RJ45",
  "Fibre multimode": "Multimode",
  "Fibre monomode": "Monomode",
  "DAC / Twinax": "DAC",
  AOC: "AOC",
  "SAS cuivre": "SAS",
};
/** Short name of a cable type, for compact lists (to translate with t). */
export const cableShortLabel = (type: PhysicalCableType) => shortLabels[type];
/** French label of a cable type, with its connector (to translate with t). */
export const cableTypeLabel = (type: PhysicalCableType) => cableLabels[type];
/** Short help shown on the DAC choice. */
export const dacHint = "DAC : câble cuivre direct, connecteurs SFP+ intégrés aux deux bouts, pour de courtes distances (jusqu’à ~7 m) dans la baie.";

/**
 * Cable colours per theme (also used by exports, which cannot read CSS variables). Fibre follows
 * the jackets of real patch cords: yellow for single-mode, aqua for multimode.
 */
export const physicalCablePalette: Record<"light" | "dark", Record<PhysicalCableType, string>> = {
  light: {
    "RJ45 cuivre": "#0ea5e9",
    "Fibre multimode": "#06b6a4",
    "Fibre monomode": "#eab308",
    "DAC / Twinax": "#8b5cf6",
    AOC: "#ec4899",
    "SAS cuivre": "#78716c",
  },
  dark: {
    "RJ45 cuivre": "#38bdf8",
    "Fibre multimode": "#2dd4bf",
    "Fibre monomode": "#facc15",
    "DAC / Twinax": "#a78bfa",
    AOC: "#f472b6",
    "SAS cuivre": "#a8a29e",
  },
};
export const physicalCableColor = (type: PhysicalCableType, dark = false) => physicalCablePalette[dark ? "dark" : "light"][type];

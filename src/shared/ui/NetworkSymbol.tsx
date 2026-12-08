import { deviceIcons } from "./deviceIcons";
import type { DeviceType } from "../../domain/model";

type SymbolStyle = { glyph: string; tint: string };
export const deviceSymbolStyles: Record<DeviceType, SymbolStyle> = {
  firewall: { glyph: "#df4b62", tint: "#fde8ec" },
  router: { glyph: "#3879d0", tint: "#e7f0fc" },
  box: { glyph: "#1f8fb3", tint: "#e3f3f8" },
  switch: { glyph: "#287ed3", tint: "#e5f1fc" },
  wifi: { glyph: "#13a879", tint: "#e2f6ef" },
  radio: { glyph: "#be185d", tint: "#fce7f3" },
  server: { glyph: "#566c92", tint: "#e9edf5" },
  hypervisor: { glyph: "#7559c5", tint: "#eeeafb" },
  vm: { glyph: "#8465cf", tint: "#f0ebfb" },
  nas: { glyph: "#7853c8", tint: "#eee9fa" },
  san: { glyph: "#7853c8", tint: "#eee9fa" },
  computer: { glyph: "#547baf", tint: "#e9eff8" },
  printer: { glyph: "#69819c", tint: "#edf1f5" },
  phone: { glyph: "#547baf", tint: "#e9eff8" },
  mobile: { glyph: "#547baf", tint: "#e9eff8" },
  tablet: { glyph: "#547baf", tint: "#e9eff8" },
  ups: { glyph: "#c98a1b", tint: "#fbf1df" },
  solar: { glyph: "#c58a05", tint: "#fdf4dc" },
  camera: { glyph: "#4f6fa8", tint: "#e9eef8" },
  access: { glyph: "#c2477a", tint: "#fbe8f0" },
  cloud: { glyph: "#3586d8", tint: "#e7f2fc" },
  rack: { glyph: "#60758a", tint: "#edf0f3" },
  patch: { glyph: "#527d86", tint: "#e8f0f1" },
  site: { glyph: "#33827d", tint: "#e5f2f1" },
  saas: { glyph: "#9160bd", tint: "#f1eafa" },
  domain: { glyph: "#6d5bc4", tint: "#eeebfa" },
  custom: { glyph: "#52627a", tint: "#edf0f4" },
  iot: { glyph: "#0f9d8a", tint: "#e0f5f2" },
  media: { glyph: "#d9663c", tint: "#fdeae3" },
  nvr: { glyph: "#4f6fa8", tint: "#e9eef8" },
  evcharger: { glyph: "#2f9e5b", tint: "#e4f5ea" },
  pbx: { glyph: "#547baf", tint: "#e9eff8" },
  alarm: { glyph: "#d2453f", tint: "#fce9e8" },
  remote: { glyph: "#3d8fb0", tint: "#e4f1f6" },
};

/** Re-exported for the exporters, which draw the same pictograms. */
export const deviceGlyphs = deviceIcons;

/** A type glyph and a soft colored disc shared by the library and topology. */
export function NetworkSymbol({ type, className = "" }: { type: DeviceType; className?: string }) {
  const Icon = deviceIcons[type];
  return (
    <span
      className={`network-symbol network-symbol-${type} ${className}`}
      style={
        {
          "--symbol-color": deviceSymbolStyles[type].glyph,
          "--symbol-tint": deviceSymbolStyles[type].tint,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <Icon size="68%" strokeWidth={1.8} />
    </span>
  );
}

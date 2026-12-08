import { createElement, forwardRef } from "react";
import { createLucideIcon, type IconNode, type LucideIcon, type LucideProps } from "lucide-react";
import type { DeviceType } from "../../domain/model";

/**
 * TopoFlow's own device pictograms, on one 24px grid and in two tones: an outline (stroke set by
 * the caller) over a soft area in the same colour, which gives each object its volume. Kept out
 * of the domain catalog so it stays UI-free.
 */
type GlyphPart = [string, Record<string, string>];

/** The soft area of a pictogram: filled with the icon's colour, without an outline of its own. */
const soft = { fill: "currentColor", fillOpacity: "0.22", stroke: "none" };
/** A small solid mark: a lens, a light, a lightning bolt. */
const solid = { fill: "currentColor", stroke: "none" };

const glyph = (name: string, parts: GlyphPart[]): LucideIcon => {
  const Icon = createLucideIcon(name, parts.map(([tag, attrs], index) => [tag, { ...attrs, key: `${name}-${index}` }]) as IconNode);
  // Lucide applies `color` to the outline only. Exports render the icon on its own, with no page
  // around it to inherit a colour from, so the soft areas need it as well.
  const Glyph = forwardRef<SVGSVGElement, LucideProps>(({ color, style, ...props }, ref) =>
    createElement(Icon, { ...props, ref, color, style: color ? { color, ...style } : style }),
  );
  Glyph.displayName = name;
  return Glyph;
};

export const deviceIcons: Record<DeviceType, LucideIcon> = {
  // The brick wall of network diagrams, staggered like a real wall, with some bricks tinted.
  firewall: glyph("TfFirewall", [
    ["path", { ...soft, d: "M12 4.5H6a3 3 0 0 0-3 3v2h9ZM7.5 9.5h9v5h-9ZM12 14.5h9v2a3 3 0 0 1-3 3h-6Z" }],
    ["rect", { x: "3", y: "4.5", width: "18", height: "15", rx: "3" }],
    ["path", { d: "M3 9.5h18M3 14.5h18M12 4.5v5M7.5 9.5v5M16.5 9.5v5M12 14.5v5" }],
  ]),
  // The router of network diagrams: a round body, two flows coming in and two going out.
  router: glyph("TfRouter", [
    ["circle", { ...soft, cx: "12", cy: "12", r: "9" }],
    ["circle", { cx: "12", cy: "12", r: "9" }],
    ["path", { d: "M13.6 10.4 17 7M13.8 7H17v3.2M10.4 13.6 7 17M10.2 17H7v-3.2M7 7l3.4 3.4M10.4 7.2v3.2H7.2M17 17l-3.4-3.4M13.6 16.8v-3.2h3.2" }],
  ]),
  // An operator's box: a low case with status lights and its built-in Wi-Fi above.
  box: glyph("TfBox", [
    ["rect", { ...soft, x: "3", y: "12.5", width: "18", height: "8", rx: "3" }],
    ["rect", { x: "3", y: "12.5", width: "18", height: "8", rx: "3" }],
    ["path", { d: "M7 16.5h.01M10 16.5h.01M14 16.5h3M9.3 8.5a3.8 3.8 0 0 1 5.4 0M6.6 5.8a7.6 7.6 0 0 1 10.8 0" }],
  ]),
  // Solar panels: a panel of cells under a rising sun.
  solar: glyph("TfSolar", [
    ["path", { ...soft, d: "M6.5 11.5h11l3 9h-17Z" }],
    ["path", { d: "M6.5 11.5h11l3 9h-17ZM5 16h14M10 11.5l-.8 9M14 11.5l.8 9" }],
    ["path", { d: "M8.5 8.5a3.5 3.5 0 0 1 7 0M12 2.5V4M6.6 4l1 1M17.4 4l-1 1" }],
  ]),
  // The switch of network diagrams: a flat case with traffic crossing it both ways.
  switch: glyph("TfSwitch", [
    ["rect", { ...soft, x: "2.5", y: "5.5", width: "19", height: "13", rx: "3" }],
    ["rect", { x: "2.5", y: "5.5", width: "19", height: "13", rx: "3" }],
    ["path", { d: "M6.5 9.75h10.5M14.9 7.65 17 9.75l-2.1 2.1M17.5 14.25H7M9.1 12.15 7 14.25l2.1 2.1" }],
  ]),
  wifi: glyph("TfAccessPoint", [
    ["rect", { ...soft, x: "5.5", y: "15", width: "13", height: "5.5", rx: "2.75" }],
    ["rect", { x: "5.5", y: "15", width: "13", height: "5.5", rx: "2.75" }],
    ["path", { d: "M9.2 10.8a4 4 0 0 1 5.6 0M6.3 7.7a8.1 8.1 0 0 1 11.4 0M12 17.75h.01" }],
  ]),
  // A dish antenna and its beam: one end of a point-to-point radio link.
  radio: glyph("TfRadioBridge", [
    ["path", { ...soft, d: "M4 10a7.31 7.31 0 0 0 10 10Z" }],
    ["path", { d: "M4 10a7.31 7.31 0 0 0 10 10ZM9 15l3-3M17 13a6 6 0 0 0-6-6M21 13A10 10 0 0 0 11 3" }],
  ]),
  server: glyph("TfServer", [
    ["rect", { ...soft, x: "3.5", y: "4", width: "17", height: "7", rx: "2.5" }],
    ["rect", { x: "3.5", y: "4", width: "17", height: "7", rx: "2.5" }],
    ["rect", { x: "3.5", y: "13", width: "17", height: "7", rx: "2.5" }],
    ["path", { d: "M7.5 7.5h.01M7.5 16.5h.01M12 7.5h4.5M12 16.5h4.5" }],
  ]),
  hypervisor: glyph("TfHypervisor", [
    ["path", { ...soft, d: "M12 3.5 20.5 8 12 12.5 3.5 8Z" }],
    ["path", { d: "M12 3.5 20.5 8 12 12.5 3.5 8Z" }],
    ["path", { d: "m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5" }],
  ]),
  // A plain cube, lit from above.
  vm: glyph("TfVirtualMachine", [
    ["path", { ...soft, d: "M12 3.5 19.5 7.5 12 11.5 4.5 7.5Z" }],
    ["path", { d: "M12 3.5 19.5 7.5v9L12 20.5l-7.5-4v-9Z" }],
    ["path", { d: "m4.5 7.5 7.5 4 7.5-4M12 11.5v9" }],
  ]),
  // A small tower seen from the front: two drive bays above its lights.
  nas: glyph("TfNas", [
    ["path", { ...soft, d: "M12 3v12H4.5V6a3 3 0 0 1 3-3Z" }],
    ["rect", { x: "4.5", y: "3", width: "15", height: "18", rx: "3" }],
    ["path", { d: "M4.5 15h15M12 3v12M8.25 11h.01M15.75 11h.01M8 18h.01M11 18h.01M14 18h2.5" }],
  ]),
  san: glyph("TfSan", [
    ["ellipse", { ...soft, cx: "12", cy: "6", rx: "7.5", ry: "2.5" }],
    ["ellipse", { cx: "12", cy: "6", rx: "7.5", ry: "2.5" }],
    ["path", { d: "M4.5 6v12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V6M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5" }],
  ]),
  computer: glyph("TfComputer", [
    ["rect", { ...soft, x: "3", y: "4", width: "18", height: "12.5", rx: "2.5" }],
    ["rect", { x: "3", y: "4", width: "18", height: "12.5", rx: "2.5" }],
    ["path", { d: "M12 16.5V20M8 20h8" }],
  ]),
  printer: glyph("TfPrinter", [
    ["rect", { ...soft, x: "3.5", y: "9", width: "17", height: "8", rx: "2.5" }],
    ["path", { d: "M7 9V5.5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1V9" }],
    ["path", { d: "M7 17H6a2.5 2.5 0 0 1-2.5-2.5v-3A2.5 2.5 0 0 1 6 9h12a2.5 2.5 0 0 1 2.5 2.5v3A2.5 2.5 0 0 1 18 17h-1" }],
    ["path", { d: "M7 14h10v6H7ZM16.5 11.75h.01" }],
  ]),
  // A desk phone: the handset beside the base, its screen and keys.
  phone: glyph("TfDeskPhone", [
    ["rect", { ...soft, x: "3", y: "3.5", width: "5", height: "17", rx: "2.5" }],
    ["rect", { x: "3", y: "3.5", width: "5", height: "17", rx: "2.5" }],
    ["rect", { x: "10", y: "5.5", width: "11", height: "15", rx: "2.5" }],
    ["path", { d: "M13 9.5h5M13.2 13.5h.01M15.5 13.5h.01M17.8 13.5h.01M13.2 16.75h.01M15.5 16.75h.01M17.8 16.75h.01" }],
  ]),
  mobile: glyph("TfSmartphone", [
    ["rect", { ...soft, x: "6.5", y: "2.5", width: "11", height: "19", rx: "2.75" }],
    ["rect", { x: "6.5", y: "2.5", width: "11", height: "19", rx: "2.75" }],
    ["path", { d: "M10.5 18.25h3" }],
  ]),
  tablet: glyph("TfTablet", [
    ["rect", { ...soft, x: "3.5", y: "3", width: "17", height: "18", rx: "2.75" }],
    ["rect", { x: "3.5", y: "3", width: "17", height: "18", rx: "2.75" }],
    ["path", { d: "M12 17.75h.01" }],
  ]),
  ups: glyph("TfUps", [
    ["rect", { ...soft, x: "5", y: "3", width: "14", height: "18", rx: "3" }],
    ["rect", { x: "5", y: "3", width: "14", height: "18", rx: "3" }],
    ["path", { ...solid, d: "M13.2 6.5 8.5 12.8h3l-.7 4.7 4.7-6.3h-3Z" }],
  ]),
  // A bullet camera on its wall bracket.
  camera: glyph("TfIpCamera", [
    ["rect", { ...soft, x: "2.5", y: "5.5", width: "15", height: "8.5", rx: "2.5" }],
    ["rect", { x: "2.5", y: "5.5", width: "15", height: "8.5", rx: "2.5" }],
    ["path", { d: "m17.5 8.25 4-1.75v6.5l-4-1.75M9 14v4H3M3 15.5V20.5" }],
    ["path", { d: "M6.5 9.75h.01" }],
  ]),
  // An ID badge on its clip.
  access: glyph("TfAccessBadge", [
    ["rect", { ...soft, x: "5", y: "6", width: "14", height: "15", rx: "2.5" }],
    ["rect", { x: "5", y: "6", width: "14", height: "15", rx: "2.5" }],
    ["path", { d: "M10 6V3h4v3" }],
    ["circle", { cx: "12", cy: "11.75", r: "2.25" }],
    ["path", { d: "M8.5 17.5c.7-1.3 2-2 3.5-2s2.8.7 3.5 2" }],
  ]),
  cloud: glyph("TfInternet", [
    ["circle", { ...soft, cx: "12", cy: "12", r: "9" }],
    ["circle", { cx: "12", cy: "12", r: "9" }],
    ["path", { d: "M3 12h18M12 3c2.7 2.5 4 5.5 4 9s-1.3 6.5-4 9c-2.7-2.5-4-5.5-4-9s1.3-6.5 4-9Z" }],
  ]),
  saas: glyph("TfSaas", [
    ["path", { ...soft, d: "M7 19h10.5a4.25 4.25 0 0 0 .6-8.45A5.8 5.8 0 0 0 7 9.5 4.75 4.75 0 0 0 7 19Z" }],
    ["path", { d: "M7 19h10.5a4.25 4.25 0 0 0 .6-8.45A5.8 5.8 0 0 0 7 9.5 4.75 4.75 0 0 0 7 19Z" }],
  ]),
  // A free object, for anything missing from the list: building blocks and one more to add.
  custom: glyph("TfCustom", [
    ["rect", { ...soft, x: "3.5", y: "3.5", width: "7.5", height: "7.5", rx: "2" }],
    ["rect", { x: "3.5", y: "3.5", width: "7.5", height: "7.5", rx: "2" }],
    ["rect", { x: "13", y: "3.5", width: "7.5", height: "7.5", rx: "2" }],
    ["rect", { x: "3.5", y: "13", width: "7.5", height: "7.5", rx: "2" }],
    ["path", { d: "M16.75 13.5v6.5M13.5 16.75H20" }],
  ]),
  // A connected object: a small device sending out radio waves.
  iot: glyph("TfConnectedObject", [
    ["circle", { ...soft, cx: "12", cy: "12", r: "3.5" }],
    ["circle", { cx: "12", cy: "12", r: "3.5" }],
    ["path", { d: "M7.2 7.2a6.8 6.8 0 0 0 0 9.6M16.8 7.2a6.8 6.8 0 0 1 0 9.6M4.2 4.2a11 11 0 0 0 0 15.6M19.8 4.2a11 11 0 0 1 0 15.6" }],
  ]),
  // A television showing a video, on its stand.
  media: glyph("TfMedia", [
    ["rect", { ...soft, x: "2.5", y: "4.5", width: "19", height: "13", rx: "2.5" }],
    ["rect", { x: "2.5", y: "4.5", width: "19", height: "13", rx: "2.5" }],
    ["path", { d: "M8 20.5h8" }],
    ["path", { ...solid, d: "M10 8.3v5.4l4.5-2.7Z" }],
  ]),
  // A low recorder: its "recording" light and its disks.
  nvr: glyph("TfVideoRecorder", [
    ["rect", { ...soft, x: "2.5", y: "6.5", width: "19", height: "10.5", rx: "2.5" }],
    ["rect", { x: "2.5", y: "6.5", width: "19", height: "10.5", rx: "2.5" }],
    ["circle", { ...solid, cx: "7.5", cy: "11.75", r: "2.2" }],
    ["path", { d: "M12.5 10h5.5M12.5 13.5h5.5M6.5 17v2M17.5 17v2" }],
  ]),
  // A charging post with its cable.
  evcharger: glyph("TfChargingStation", [
    ["rect", { ...soft, x: "4", y: "3", width: "10.5", height: "18", rx: "2.5" }],
    [
      "path",
      {
        d: "M4 21V5.5A2.5 2.5 0 0 1 6.5 3H12a2.5 2.5 0 0 1 2.5 2.5V21M2.5 21h13.5M14.5 12.5h1.75a1.75 1.75 0 0 1 1.75 1.75v2.5a1.75 1.75 0 0 0 3.5 0V9.5L18.5 6.5",
      },
    ],
    ["path", { ...solid, d: "M10.2 6.5 6.8 11.5h2.3l-.6 3.8 3.4-5h-2.3Z" }],
  ]),
  // A phone system: a handset and the lines it distributes.
  pbx: glyph("TfPhoneSystem", [
    [
      "path",
      {
        ...soft,
        d: "M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384",
      },
    ],
    [
      "path",
      {
        d: "M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384",
      },
    ],
    ["path", { d: "M13.5 6.5h3.5M17 2.5h4.5M17 6.5h4.5M17 10.5h4.5M17 2.5v8" }],
  ]),
  // An alarm siren sending out its signal.
  alarm: glyph("TfAlarm", [
    ["path", { ...soft, d: "M7 16.5V13a5 5 0 0 1 10 0v3.5Z" }],
    ["path", { d: "M7 16.5V13a5 5 0 0 1 10 0v3.5" }],
    ["rect", { x: "4.5", y: "16.5", width: "15", height: "4", rx: "1.5" }],
    ["path", { d: "M12 3v2.5M4.8 5.8 6.5 7.5M19.2 5.8 17.5 7.5M2.8 13h2M19.2 13h2" }],
  ]),
  // A person, for someone connecting from outside.
  remote: glyph("TfRemoteUser", [
    ["circle", { ...soft, cx: "12", cy: "8", r: "4.5" }],
    ["circle", { cx: "12", cy: "8", r: "4.5" }],
    ["path", { d: "M4 20.5c.9-3.7 4-5.5 8-5.5s7.1 1.8 8 5.5" }],
  ]),
  // A domain name: a browser window with the address bar tinted,.
  domain: glyph("TfDomain", [
    ["path", { ...soft, d: "M2.5 9.5V7A2.5 2.5 0 0 1 5 4.5h14A2.5 2.5 0 0 1 21.5 7v2.5Z" }],
    ["rect", { x: "2.5", y: "4.5", width: "19", height: "15", rx: "2.5" }],
    ["path", { d: "M2.5 9.5h19M6 7h.01M8.5 7h.01M11 7h.01M8.5 14.5h7" }],
  ]),
  site: glyph("TfSite", [
    ["path", { ...soft, d: "M3.5 20.5V6A2.5 2.5 0 0 1 6 3.5h6A2.5 2.5 0 0 1 14.5 6v14.5Z" }],
    ["path", { d: "M3.5 20.5V6A2.5 2.5 0 0 1 6 3.5h6A2.5 2.5 0 0 1 14.5 6v14.5M14.5 10.5H18a2.5 2.5 0 0 1 2.5 2.5v7.5M2 20.5h20" }],
    ["path", { d: "M7 8h.01M11 8h.01M7 12h.01M11 12h.01M7 16h.01M11 16h.01M17.5 14h.01M17.5 17h.01" }],
  ]),
  rack: glyph("TfRack", [
    ["path", { ...soft, d: "M5.5 7.5V5A2.5 2.5 0 0 1 8 2.5h8A2.5 2.5 0 0 1 18.5 5v2.5Z" }],
    ["rect", { x: "5.5", y: "2.5", width: "13", height: "19", rx: "2.5" }],
    ["path", { d: "M5.5 7.5h13M5.5 12h13M5.5 16.5h13M8.5 5h.01M8.5 9.75h.01M8.5 14.25h.01M8.5 19h.01" }],
  ]),
  patch: glyph("TfPatchPanel", [
    ["rect", { ...soft, x: "2.5", y: "7", width: "19", height: "10", rx: "2.5" }],
    ["rect", { x: "2.5", y: "7", width: "19", height: "10", rx: "2.5" }],
    ["path", { d: "M6.5 12h.01M9.5 12h.01M12.5 12h.01M15.5 12h.01M18.25 10.25v3.5" }],
  ]),
};

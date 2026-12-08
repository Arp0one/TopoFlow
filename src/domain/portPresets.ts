import type { DeviceType } from "./model";

/**
 * Realistic port counts per device type: values offered in the lists, the default for new
 * equipment, and the maximum accepted for a custom count. Types without ports have max 0.
 */
type PortPreset = { options: readonly number[]; default: number; max: number };

const none: PortPreset = { options: [], default: 0, max: 0 };
export const portPresets: Record<DeviceType, PortPreset> = {
  switch: { options: [5, 8, 16, 24, 48], default: 24, max: 52 },
  patch: { options: [12, 24, 48], default: 24, max: 96 },
  firewall: { options: [4, 8, 12, 16], default: 8, max: 24 },
  router: { options: [2, 4, 8], default: 4, max: 16 },
  box: { options: [1, 2, 4], default: 4, max: 8 },
  solar: { options: [0, 1, 2], default: 1, max: 4 },
  wifi: { options: [1, 2], default: 1, max: 4 },
  radio: { options: [1, 2], default: 1, max: 2 },
  server: { options: [2, 4, 8], default: 4, max: 16 },
  hypervisor: { options: [2, 4, 8], default: 4, max: 16 },
  nas: { options: [1, 2, 4], default: 2, max: 8 },
  san: { options: [2, 4, 8], default: 4, max: 16 },
  vm: { options: [1, 2], default: 1, max: 8 },
  computer: { options: [1], default: 1, max: 4 },
  printer: { options: [1], default: 1, max: 2 },
  camera: { options: [1], default: 1, max: 2 },
  access: { options: [1], default: 1, max: 2 },
  ups: { options: [1], default: 1, max: 2 },
  phone: { options: [2], default: 2, max: 2 },
  mobile: none,
  tablet: none,
  cloud: none,
  saas: none,
  domain: none,
  // A free object starts without ports; up to 48 when it needs some.
  custom: { options: [0, 1, 2, 4, 8, 16, 24], default: 0, max: 48 },
  iot: { options: [0, 1], default: 1, max: 2 },
  media: { options: [0, 1], default: 1, max: 2 },
  nvr: { options: [1, 2, 8, 16], default: 1, max: 32 },
  evcharger: { options: [0, 1], default: 1, max: 2 },
  pbx: { options: [1, 2, 4], default: 1, max: 8 },
  alarm: { options: [0, 1], default: 1, max: 2 },
  remote: none,
  site: none,
  rack: none,
};

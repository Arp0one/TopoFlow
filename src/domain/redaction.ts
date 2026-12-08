import type { Device, Project } from "./model";

/** A device without what should not leave the company: addresses, serial number, notes, links. */
const redactDevice = (device: Device): Device => ({
  ...device,
  ip: "",
  mask: "",
  ipv6: undefined,
  publicIp: undefined,
  mac: "",
  serial: "",
  notes: "",
  extra: "",
  routes: undefined,
  // A site's description is its postal address, which the customer knows.
  description: device.type === "site" ? device.description : "",
  adminUrl: "",
  firmware: undefined,
  ssids: undefined,
  interfaces: device.interfaces?.map((item) => ({ ...item, ip: "", mask: "", ipv6: undefined })),
});

/** The project to show a customer: same diagram, no technical details. */
export const redactProject = (project: Project): Project => ({
  ...project,
  devices: project.devices.map(redactDevice),
  // A VLAN's network is an address range: its number and name stay, like the VLANs on the cards.
  vlans: project.vlans.map((vlan) => ({ ...vlan, network: "" })),
});

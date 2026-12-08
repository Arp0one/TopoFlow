import { blankProject, makeDevice, uid, type DeviceType, type Project } from "../../src/domain/model";
import { cableColors } from "../../src/domain/catalog";
export function demoProject(): Project {
  const p = blankProject("Infrastructure · Siège Paris");
  const add = (type: DeviceType, name: string, x: number, y: number, ip = "", model = "") => {
    const d = makeDevice(type, name);
    d.ip = ip;
    d.model = model;
    d.location = "Paris · Salle serveur";
    p.devices.push(d);
    p.view.positions[d.id] = { x, y };
    return d;
  };
  const cloud = add("cloud", "Internet", 410, 0, "", "Accès fibre · 1 Gbit/s");
  const fw = add("firewall", "FW-PAR-01", 410, 180, "192.168.1.1", "FortiGate 60F");
  fw.manufacturer = "Fortinet";
  fw.description = "Passerelle principale et filtrage des accès Internet";
  const sw = add("switch", "SW-CORE-01", 410, 380, "192.168.10.2", "Aruba Instant On 1930");
  sw.manufacturer = "HPE Aruba";
  sw.vlan = "10, 20, 30";
  sw.ports = Array.from({ length: 24 }, (_, i) => ({
    ...sw.ports[0],
    id: uid(),
    name: `Gi1/0/${i + 1}`,
  }));
  const hv = add("hypervisor", "HV-PROD-01", 90, 590, "192.168.10.10", "Proxmox VE");
  const nas = add("nas", "NAS-BACKUP-01", 410, 590, "192.168.10.20", "Synology RS1221+");
  const ap = add("wifi", "AP-BUREAU-01", 730, 590, "192.168.20.5", "Aruba AP22");
  const vm = makeDevice("vm", "VM-GLPI");
  vm.hostId = hv.id;
  vm.ip = "192.168.10.101";
  vm.description = "Inventaire et gestion des demandes";
  p.devices.push(vm); // Referenced VMs stay off the main physical view.
  p.view.positions[vm.id] = { x: 90, y: 800 };
  const ad = makeDevice("vm", "VM-AD-01");
  ad.hostId = hv.id;
  ad.ip = "192.168.10.100";
  p.devices.push(ad);
  p.view.positions[ad.id] = { x: 90, y: 960 };
  const link = (source: typeof fw, target: typeof fw, type: keyof typeof cableColors, label: string, si = 0, ti = 0) =>
    p.connections.push({
      id: uid(),
      source: source.id,
      target: target.id,
      sourcePort: source.ports[si]?.id,
      targetPort: target.ports[ti]?.id,
      sourceSide: "bottom",
      targetSide: "top",
      type,
      label,
      color: cableColors[type],
      width: 2,
      dashed: false,
    });
  link(cloud, fw, "Fibre monomode", "WAN · 1 Gbit/s");
  link(fw, sw, "RJ45 cuivre", "Trunk · VLAN 10 / 20 / 30", 1);
  link(sw, hv, "Fibre monomode", "10 Gbit/s", 1);
  link(sw, nas, "RJ45 cuivre", "Sauvegarde", 2);
  link(sw, ap, "RJ45 cuivre", "PoE · VLAN 20", 3);
  const group = uid();
  p.containers.push({
    id: group,
    name: "LAN · SIÈGE PARIS",
    color: "#5b879a",
    width: 960,
    height: 510,
  });
  p.view.positions[group] = { x: 40, y: 325 };
  return p;
}

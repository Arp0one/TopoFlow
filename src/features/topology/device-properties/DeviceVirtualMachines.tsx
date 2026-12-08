import { t } from "../../../i18n";
import { Plus, ArrowUpRight, Layers } from "lucide-react";
import { addHostedVM, revealVM } from "../../../domain/hypervisors";
import type { DevicePanelProps } from "./types";

export function DeviceVirtualMachines({ p, d, commit, onSelect, setTab }: DevicePanelProps) {
  return (
    <>
      {d.type === "hypervisor" && (
        <>
          <div className="section-label">{t("Machines virtuelles")}</div>
          {p.devices
            .filter((vm) => vm.hostId === d.id)
            .map((vm) => (
              <button
                className="vm-row"
                key={vm.id}
                onClick={() => {
                  commit((p) => revealVM(p, vm.id));
                  onSelect({ nodes: [vm.id] });
                  setTab("general");
                }}
              >
                <Layers size={17} />
                <span>
                  <strong>{vm.name}</strong>
                  <small>{vm.ip || t("IP non renseignée")}</small>
                </span>
                <ArrowUpRight size={14} />
              </button>
            ))}
          <button className="full-button" disabled={p.devices.length >= 1000} onClick={() => commit((p) => addHostedVM(p, d.id))}>
            <Plus size={16} /> {t("Ajouter une VM")}{" "}
          </button>
        </>
      )}
    </>
  );
}

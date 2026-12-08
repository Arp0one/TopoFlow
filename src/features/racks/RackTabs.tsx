import { Plus, Server } from "lucide-react";
import type { Device, Project } from "../../domain/model";
import { rackCapacity } from "../../domain/racks";
import { rackUsedUnits } from "../../domain/rackEditing";
import { t } from "../../i18n";

/** One tab per rack, with the units used, and the button adding a rack. */
export function RackTabs({
  project,
  racks,
  activeRackId,
  onSelect,
  onAdd,
  readOnly,
}: {
  project: Project;
  racks: Device[];
  activeRackId?: string;
  onSelect: (rackId: string) => void;
  onAdd: () => void;
  readOnly: boolean;
}) {
  return (
    <div className="rack-tabs-bar">
      <div className="rack-tabs" role="tablist" aria-label={t("Baies")}>
        {racks.map((rack) => (
          <button key={rack.id} type="button" role="tab" aria-selected={rack.id === activeRackId} onClick={() => onSelect(rack.id)}>
            <Server size={14} aria-hidden="true" />
            {rack.name}
            <small>
              {rackUsedUnits(project, rack.id)}/{rackCapacity(rack)}U
            </small>
          </button>
        ))}
      </div>
      <button type="button" className="secondary rack-new-button" disabled={readOnly} onClick={onAdd}>
        <Plus size={15} />
        {t("Nouvelle baie")}
      </button>
    </div>
  );
}

import { useState } from "react";
import type { Device, Project } from "../../domain/model";
import { freeStarts } from "../../domain/racks";
import { t } from "../../i18n";
import { Modal } from "../../shared/ui/Modal";
import { RackSlotFields } from "./RackSlotFields";

/** « Installer » for equipment out of the racks: the person chooses the rack and the place. */
export function RackInstallDialog({
  project,
  racks,
  device,
  initialRackId,
  height,
  onInstall,
  onClose,
}: {
  project: Project;
  racks: Device[];
  device: Device;
  initialRackId: string;
  /** Units the equipment takes. */
  height: number;
  /** Returns the reason it could not be installed, or "". */
  onInstall: (rackId: string, start: number) => string;
  onClose: () => void;
}) {
  const [rackId, setRackId] = useState(initialRackId);
  const [start, setStart] = useState<number>();
  const [error, setError] = useState("");
  const chosen = start !== undefined && freeStarts(project, rackId, height, device.id).includes(start) ? start : undefined;
  return (
    <Modal title={`${t("Installer")} ${device.name}`} onClose={onClose}>
      <div className="modal-body add-to-rack">
        <form
          className="add-to-rack-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (chosen === undefined) return;
            const refusal = onInstall(rackId, chosen);
            if (refusal) setError(refusal);
            else onClose();
          }}
        >
          <RackSlotFields
            project={project}
            racks={racks}
            rackId={rackId}
            onRack={setRackId}
            height={height}
            exclude={device.id}
            start={start}
            onStart={setStart}
          />
          <button type="submit" className="primary" disabled={chosen === undefined}>
            {t("Installer")}
          </button>
        </form>
        {error && (
          <p className="add-to-rack-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

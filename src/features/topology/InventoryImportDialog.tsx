import { useState } from "react";
import { applyInventory, previewInventory, type InventoryPreview } from "../../domain/inventoryImport";
import type { Project } from "../../domain/model";
import { t } from "../../i18n";
import { Modal } from "../../shared/ui/Modal";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_DEVICES = 1000;

/** Adds devices from a CSV file, after showing what would be added and what would not. */
export function InventoryImportDialog({ project, commit, onClose }: { project: Project; commit: (update: Project) => void; onClose: () => void }) {
  const [preview, setPreview] = useState<InventoryPreview>();
  const [error, setError] = useState("");
  const read = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError("Le fichier dépasse la limite de 5 Mo.");
      return;
    }
    setError("");
    setPreview(previewInventory(project, await file.text()));
  };
  const tooMany = !!preview && project.devices.length + preview.rows.length > MAX_DEVICES;
  return (
    <Modal title={t("Importer un inventaire")} onClose={onClose}>
      <div className="modal-body">
        <p className="muted">
          {t(
            "Un fichier CSV avec une ligne de titres. Colonnes reconnues : nom, type, IP, masque, VLAN, MAC, série, fabricant, modèle, site, emplacement, notes.",
          )}
        </p>
        <label className="field">
          <span>{t("Fichier CSV")}</span>
          <input type="file" accept=".csv,.txt,text/csv" onChange={(event) => void read(event.target.files?.[0])} />
        </label>
        {error && (
          <p className="field-error" role="alert">
            {t(error)}
          </p>
        )}
        {preview && (
          <>
            <p>
              <strong>{preview.rows.length}</strong> {t("équipement(s) à ajouter")}
              {preview.skipped.length > 0 && ` · ${preview.skipped.length} ${t("ligne(s) ignorée(s)")}`}
            </p>
            {preview.skipped.length > 0 && (
              <ul className="muted">
                {preview.skipped.slice(0, 8).map((item) => (
                  <li key={item.line}>
                    {t("Ligne")} {item.line} : {t(item.reason)}
                  </li>
                ))}
              </ul>
            )}
            {tooMany && (
              <p className="field-error" role="alert">
                {t("Limite de 1 000 équipements atteinte.")}
              </p>
            )}
            <button
              type="button"
              className="primary"
              disabled={!preview.rows.length || tooMany}
              onClick={() => {
                commit(applyInventory(project, preview.rows));
                onClose();
              }}
            >
              {t("Ajouter au projet")}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

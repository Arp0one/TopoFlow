import { Copy, Trash2 } from "lucide-react";
import { t } from "../../i18n";
import { InspectorHeading } from "./InspectorHeading";

/** The panel when several objects are selected: arranging them, duplicating, deleting. */
export function MultipleSelectionPanel({
  count,
  readOnly,
  onAlign,
  onDuplicate,
  onDelete,
  onClose,
}: {
  count: number;
  readOnly?: boolean;
  onAlign: (mode: "left" | "top" | "horizontal") => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <aside className="inspector">
      <InspectorHeading title={`${count} ${t("éléments")}`} onClose={onClose} />
      <div className="inspector-body">
        <fieldset className="inspector-readonly-fields" disabled={readOnly}>
          <p className="muted">{t("Organisez votre sélection pour une topologie plus lisible. Les équipements verrouillés restent fixes.")}</p>
          <button className="full-button" onClick={() => onAlign("left")}>
            {t("Aligner à gauche")}
          </button>
          <button className="full-button" onClick={() => onAlign("top")}>
            {t("Aligner en haut")}
          </button>
          <button className="full-button" disabled={count < 3} onClick={() => onAlign("horizontal")}>
            {t("Espacer horizontalement")}
          </button>
          <button className="full-button" onClick={onDuplicate}>
            <Copy size={16} /> {t("Dupliquer les équipements")}
          </button>
          <button className="full-button danger" onClick={onDelete}>
            <Trash2 size={16} /> {t("Supprimer la sélection")}
          </button>
        </fieldset>
      </div>
    </aside>
  );
}

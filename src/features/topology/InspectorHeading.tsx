import { X } from "lucide-react";
import { t } from "../../i18n";

/** The title bar of the properties panel, with its close button. */
export function InspectorHeading({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="panel-heading">
      <h2>{title}</h2>
      <button className="icon-button" onClick={onClose} aria-label={t("Fermer les propriétés")} title={t("Fermer les propriétés")}>
        <X size={18} />
      </button>
    </div>
  );
}

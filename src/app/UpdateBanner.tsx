import { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { t } from "../i18n";
import { applyUpdate, useUpdateReady } from "./serviceWorker";

/** Offers to reload when a newer version of TopoFlow has been downloaded in the background. */
export function UpdateBanner() {
  const ready = useUpdateReady();
  const [dismissed, setDismissed] = useState(false);
  if (!ready || dismissed) return null;
  return (
    <div className="update-banner" role="status">
      <RefreshCw size={16} aria-hidden="true" />
      <span>{t("Une nouvelle version de TopoFlow est disponible.")}</span>
      <button type="button" className="primary" onClick={applyUpdate}>
        {t("Mettre à jour")}
      </button>
      <button type="button" className="icon-button" aria-label={t("Plus tard")} title={t("Plus tard")} onClick={() => setDismissed(true)}>
        <X size={16} />
      </button>
    </div>
  );
}

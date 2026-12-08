import { X } from "lucide-react";
import { t } from "../i18n";
import { useAutoDismiss } from "../shared/ui/useAutoDismiss";

/**
 * The app-wide notification under the header: errors stay 8 s, other messages 5 s, the countdown
 * pausing while hovered or focused. `version` restarts it when the same message is sent again.
 */
export function Toast({ message, error, version, onClose }: { message: string; error: boolean; version: number; onClose: () => void }) {
  const pause = useAutoDismiss(!!message, error ? "error" : "info", `${version}:${message}`, onClose);
  if (!message) return null;
  return (
    <div className={`toast ${error ? "error" : ""}`} role={error ? "alert" : "status"} {...pause}>
      <span>{t(message)}</span>
      <button className="icon-button" aria-label={t("Fermer le message")} title={t("Fermer le message")} onClick={onClose}>
        <X size={17} />
      </button>
    </div>
  );
}

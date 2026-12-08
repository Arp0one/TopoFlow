import { EthernetPort, Plug, Trash2, X } from "lucide-react";
import type { PlanOutlet } from "../../domain/model";
import { t } from "../../i18n";

/** Settings of the outlet selected on the plan, at the top of the side panel: label, kind, sockets, UPS. */
export function PlanOutletSettings({
  outlet,
  readOnly,
  update,
  onRemove,
  onClose,
}: {
  outlet: PlanOutlet;
  readOnly: boolean;
  update: (patch: Partial<Omit<PlanOutlet, "id">>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const name = outlet.kind === "power" ? t("Prise électrique") : t("Prise réseau");
  return (
    <section className="plan-device-settings" aria-label={`${t("Réglages")} : ${name} ${outlet.label}`}>
      <header>
        <span className={`plan-outlet-settings-icon is-${outlet.kind}`} aria-hidden="true">
          {outlet.kind === "power" ? <Plug size={17} /> : <EthernetPort size={17} />}
        </span>
        <span>
          <strong>{outlet.label.trim() || name}</strong>
          <small>{name}</small>
        </span>
        <button type="button" className="icon-button" aria-label={t("Fermer les réglages")} title={t("Fermer les réglages")} onClick={onClose}>
          <X size={16} />
        </button>
      </header>
      <div className="plan-device-settings-fields">
        <label className="field">
          <span>{t("Étiquette")}</span>
          <input value={outlet.label} maxLength={20} disabled={readOnly} onChange={(event) => update({ label: event.target.value })} />
        </label>
        <label className="field">
          <span>{t("Sorte")}</span>
          <select value={outlet.kind} disabled={readOnly} onChange={(event) => update({ kind: event.target.value as PlanOutlet["kind"] })}>
            <option value="power">{t("Prise électrique")}</option>
            <option value="network">{t("Prise réseau")}</option>
          </select>
        </label>
        <label className="field">
          <span>{t("Nombre de prises")}</span>
          <select value={outlet.count} disabled={readOnly} onChange={(event) => update({ count: Number(event.target.value) })}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </label>
        {outlet.kind === "power" && (
          <label className="add-to-rack-check">
            <input
              type="checkbox"
              checked={!!outlet.ups}
              disabled={readOnly}
              onChange={(event) => update({ ups: event.target.checked || undefined })}
            />
            {t("Sur onduleur (alimentation secourue)")}
          </label>
        )}
      </div>
      <button type="button" className="secondary plan-device-settings-remove" disabled={readOnly} onClick={onRemove}>
        <Trash2 size={15} aria-hidden="true" />
        {t("Supprimer la prise")}
      </button>
    </section>
  );
}

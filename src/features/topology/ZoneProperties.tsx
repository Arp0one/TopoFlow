import type { Project } from "../../domain/model";
import { updateZone, zoneSide } from "../../domain/topologyEditing";
import { t } from "../../i18n";
import { Field } from "../../shared/ui/Fields";

type Zone = Project["containers"][number];

/** The fields of a selected zone. */
export function ZoneProperties({ zone, commit, readOnly }: { zone: Zone; commit: (fn: (p: Project) => Project) => void; readOnly?: boolean }) {
  const update = (patch: Partial<Zone>) => commit((p) => updateZone(p, zone.id, patch));
  return (
    <>
      <button
        type="button"
        className="equipment-position-switch"
        role="switch"
        aria-label={t("Verrouiller la position")}
        aria-checked={Boolean(zone.locked)}
        disabled={readOnly}
        onClick={() => update({ locked: !zone.locked })}
      >
        <span>{t("Verrouiller la position")}</span>
        <span className="equipment-switch-track" aria-hidden="true">
          <span />
        </span>
      </button>
      <button
        type="button"
        className="equipment-position-switch"
        role="switch"
        aria-label={t("Déplacer avec son contenu")}
        aria-checked={Boolean(zone.moveContent)}
        disabled={readOnly}
        onClick={() => update({ moveContent: !zone.moveContent })}
      >
        <span>{t("Déplacer avec son contenu")}</span>
        <span className="equipment-switch-track" aria-hidden="true">
          <span />
        </span>
      </button>
      <Field label={t("Nom de la zone")} value={zone.name} onChange={(name) => update({ name })} />
      {(["width", "height"] as const).map((side) => (
        <Field
          key={side}
          label={side === "width" ? t("Largeur") : t("Hauteur")}
          type="number"
          value={String(zone[side])}
          readOnly={readOnly || Boolean(zone.locked)}
          onChange={(value) => update({ [side]: zoneSide(Number(value)) })}
        />
      ))}
      <label className="field">
        <span>{t("Couleur")}</span>
        <input type="color" value={zone.color} onChange={(event) => update({ color: event.target.value })} />
      </label>
    </>
  );
}

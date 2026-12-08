import {
  cableColors,
  cableDisplayColor,
  drawnLink,
  internetAccessLabels,
  internetAccessOf,
  isInternetLink,
  lineStyleOf,
  linkKind,
  type InternetAccess,
  type LinkKind,
} from "../../domain/catalog";
import { bandwidthIssue } from "../../domain/bandwidth";
import { devicesUnderHandRoute } from "../../domain/routing";
import { carriesVlans, linkVlanMode, linkVlans } from "../../domain/vlans";
import { topologyProjection } from "../../domain/hypervisors";
import type { Connection, Project } from "../../domain/model";
import { internetAccesses } from "../../domain/model/schema";
import { updateCable } from "../../domain/topologyEditing";
import { t } from "../../i18n";
import { Field, SelectField } from "../../shared/ui/Fields";

/** The diagram only tells a link from a VPN or a radio link: real cables are in the physical view. */
const LINK = "link";
const VPN = "VPN site-à-site";
const RADIO = "Liaison radio";
/** A type the person names; the cable stays a plain link. */
const CUSTOM = "custom";
const DEFAULT_CABLE = "RJ45 cuivre";
const CABLE_WIDTHS = [1, 2, 3, 4, 5, 6];
const LINE_STYLES = [
  ["solid", "Continu", "0"],
  ["dashed", "Tirets", "6 4"],
  ["dotted", "Pointillés", "0.1 4"],
] as const;

/**
 * The fields of a selected cable. An Internet link has no link type; its access type (fibre,
 * ADSL…) is physical, chosen in the physical view only.
 */
export function CableProperties({
  project,
  cable,
  commit,
  readOnly,
  physical = false,
}: {
  project: Project;
  cable: Connection;
  commit: (fn: (p: Project) => Project) => void;
  readOnly?: boolean;
  physical?: boolean;
}) {
  const update = (patch: Partial<Connection>) => commit((p) => updateCable(p, cable.id, patch));
  const internet = isInternetLink(project.devices, cable);
  const kind = linkKind(project.devices, cable);
  /** A link to an online service (a cloud service on Internet, a domain): no link type, access nor carrier. */
  const hostedService = kind === "service";
  const issue = bandwidthIssue(project, cable);
  // A route drawn by hand is not kept off the devices: say which ones hide part of it.
  const shown = cable.waypoints?.length ? topologyProjection(project) : undefined;
  const hiddenUnder = shown ? devicesUnderHandRoute(shown, cable).map((id) => shown.devices.find((device) => device.id === id)?.name ?? id) : [];
  return (
    <>
      {!readOnly && (
        <p className="cable-move-hint">
          {t("Pour rebrancher ce câble, faites glisser l’un des deux ronds à ses extrémités vers un autre point de connexion.")}
        </p>
      )}
      {hostedService ? null : internet ? (
        physical && (
          <SelectField
            label={t("Type d’accès")}
            value={internetAccessOf(cable)}
            onChange={(access) => update({ access: access as InternetAccess })}
            options={internetAccesses.map((value) => ({ value, label: t(internetAccessLabels[value].long) }))}
          />
        )
      ) : (
        <SelectField
          label={t("Type de liaison")}
          value={cable.type === VPN || cable.type === RADIO ? cable.type : cable.customType !== undefined ? CUSTOM : LINK}
          onChange={(value) => {
            const type = value === VPN || value === RADIO ? value : DEFAULT_CABLE;
            // A new type brings back its colour and its default line style.
            update({ type, color: cableColors[type], lineStyle: undefined, dashed: false, customType: value === CUSTOM ? "" : undefined });
          }}
          options={[
            { value: LINK, label: t("Liaison") },
            { value: VPN, label: t(VPN) },
            { value: RADIO, label: t(RADIO) },
            { value: CUSTOM, label: t("Autre (type libre)") },
          ]}
        />
      )}
      {!internet && !hostedService && cable.customType !== undefined && (
        <Field
          label={t("Nom du type")}
          value={cable.customType}
          placeholder={t("MPLS, CPL, fibre noire…")}
          maxLength={40}
          onChange={(customType) => update({ customType: customType.trim() })}
        />
      )}
      <Field label={t("Libellé")} value={cable.label} onChange={(label) => update({ label })} />
      <div className="field-row">
        <Field label={t("Débit")} value={cable.bandwidth || ""} placeholder="1 Gbit/s" onChange={(bandwidth) => update({ bandwidth })} />
        {/* The carrier only matters on an Internet access link. */}
        {internet && !hostedService && (
          <Field label={t("Opérateur / fournisseur")} value={cable.provider || ""} onChange={(provider) => update({ provider })} />
        )}
      </div>
      {issue && (
        <p className="cable-warning" role="status">
          {t("Débit supérieur aux ports de")} {issue.device.name} (
          {issue.limitMbps >= 1000 ? `${issue.limitMbps / 1000} Gbit/s` : `${issue.limitMbps} Mbit/s`})
        </p>
      )}
      {!internet && !hostedService && (
        <Field
          label={t("Agrégat (LACP)")}
          value={cable.aggregate ?? ""}
          placeholder="LAG1"
          onChange={(aggregate) => update({ aggregate: aggregate.trim() || undefined })}
        />
      )}
      {carriesVlans(project, cable) && <CableVlans project={project} cable={cable} update={update} />}
      <CableAppearance cable={cable} kind={kind} update={update} />
      {!readOnly && (
        <p className="cable-move-hint">{t("Double-cliquez sur le câble pour ajouter un point de passage, sur un point pour le retirer.")}</p>
      )}
      {hiddenUnder.length > 0 && (
        <p className="cable-warning" role="status">
          {t("Ce tracé passe sous")} {hiddenUnder.join(", ")}
        </p>
      )}
      {/* Points placed by hand and ends fixed on a connection point both go. */}
      {!readOnly && (!!cable.waypoints?.length || cable.sourceSideFixed || cable.targetSideFixed) && (
        <button
          type="button"
          className="secondary"
          onClick={() => update({ waypoints: undefined, sourceSideFixed: undefined, targetSideFixed: undefined })}
        >
          {t("Revenir au tracé automatique")}
        </button>
      )}
    </>
  );
}

/** Trunk or access, deduced from the VLANs both ends carry unless set by hand, and the VLANs carried. */
function CableVlans({ project, cable, update }: { project: Project; cable: Connection; update: (patch: Partial<Connection>) => void }) {
  const vlans = linkVlans(project, cable);
  const deduced = linkVlanMode(project, { ...cable, vlanMode: undefined });
  const modeLabel = (mode: "trunk" | "access" | undefined) => (mode === "trunk" ? "Trunk" : mode === "access" ? t("Accès") : "");
  return (
    <>
      <SelectField
        label={t("Mode VLAN")}
        value={cable.vlanMode ?? ""}
        onChange={(value) => update({ vlanMode: value === "trunk" || value === "access" ? value : undefined })}
        options={[
          { value: "", label: deduced ? `${t("Automatique")} (${modeLabel(deduced)})` : t("Automatique") },
          { value: "trunk", label: "Trunk" },
          { value: "access", label: t("Accès") },
        ]}
      />
      <p className="cable-move-hint">
        {vlans.length ? `${t("VLAN transportés")} : ${vlans.join(", ")}` : t("Aucun VLAN commun aux deux équipements.")}
      </p>
    </>
  );
}

function CableAppearance({ cable, kind, update }: { cable: Connection; kind: LinkKind; update: (patch: Partial<Connection>) => void }) {
  const currentStyle = lineStyleOf(drawnLink(cable, kind));
  return (
    <fieldset className="cable-appearance">
      <legend>{t("Apparence")}</legend>
      <div className="cable-appearance-row">
        <input
          type="color"
          className="cable-color"
          aria-label={t("Couleur")}
          title={t("Couleur")}
          value={cableDisplayColor(cable, false, kind)}
          onChange={(event) => update({ color: event.target.value })}
        />
        <select
          className="cable-width"
          aria-label={t("Épaisseur")}
          title={t("Épaisseur")}
          value={String(cable.width)}
          onChange={(event) => update({ width: Number(event.target.value) })}
        >
          {CABLE_WIDTHS.map((width) => (
            <option key={width} value={width}>
              {width} px
            </option>
          ))}
        </select>
        <div className="cable-style" role="group" aria-label={t("Style de trait")}>
          {LINE_STYLES.map(([style, label, dash]) => (
            <button
              key={style}
              type="button"
              aria-pressed={currentStyle === style}
              aria-label={t(label)}
              title={t(label)}
              onClick={() => update({ lineStyle: style, dashed: style === "dashed" })}
            >
              <svg width="26" height="8" viewBox="0 0 26 8" aria-hidden="true">
                <line x1="2" y1="4" x2="24" y2="4" strokeWidth="2.4" strokeLinecap="round" strokeDasharray={dash} />
              </svg>
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

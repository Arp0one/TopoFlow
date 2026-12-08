import { cardAddress, formatIpMask } from "../../domain/addressing";
import { VM_PAGE_SIZE } from "../../domain/vmGeometry";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";
import { adminLink } from "../../domain/deviceProperties";
import { boxModeLabels, cardMetric } from "../../domain/interfaces";
import { domainExpiry } from "../../domain/domains";
import { deviceStatusLabels } from "../../domain/lifecycle";
import { t, useLanguage } from "../../i18n";
import { cardHasInfo } from "../../domain/racks";
import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Plus, ArrowUpRight, LockKeyhole, Wifi } from "lucide-react";
import { memo } from "react";
import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import { catalog, NODE_SHAPE_BOX, internetShape, siteShape, deviceTypeLabel } from "../../domain/catalog";
import { localizedDeviceName, type Device, type CustomIcon, type Side } from "../../domain/model";
import { anchor } from "../../domain/routing";
type DeviceFlowNode = Node<
  {
    device: Device;
    /** With one site shown alone: where this device is linked, outside it. */
    outside?: string[];
    connectedSides?: Side[];
    icon?: CustomIcon;
    /** Logos of the device's services, by service id. */
    serviceIcons?: Record<string, CustomIcon>;
    vmCount: number;
    vmPage?: number;
    onVMPage?: (id: string, page: number) => void;
    onAddVM?: (id: string) => void;
    siteName?: string;
    memberCount?: number;
    onToggleVMs?: (hypervisorId: string) => void;
    readOnly?: boolean;
  },
  "device"
>;
/** What needs attention on a card: its status when it is not in service, and a warranty or support ending. */
function CardFlags({ device, outside = [] }: { device: Device; outside?: string[] }) {
  const planning = device.status && device.status !== "active";
  const redundancy = device.redundancy?.group.trim();
  if (!planning && !redundancy && !outside.length) return null;
  return (
    <span className="card-flags">
      {outside.map((place) => (
        <span className="card-flag" key={place}>
          {t("vers")} {place}
        </span>
      ))}
      {redundancy && (
        <span className="card-flag">
          {device.redundancy!.mode === "ha" ? "HA" : "Stack"} · {redundancy}
        </span>
      )}
      {planning && <span className="card-flag">{t(deviceStatusLabels[device.status!])}</span>}
    </span>
  );
}

export const DeviceNode = memo(function DeviceNode({
  data,
  selected,
  positionAbsoluteX,
  positionAbsoluteY,
  width,
  height,
}: NodeProps<DeviceFlowNode>) {
  const box = { x: positionAbsoluteX, y: positionAbsoluteY, width: width ?? 0, height: height ?? 0 };
  const language = useLanguage();
  const d = data.device;
  const meta = catalog[d.type];
  const displayName = localizedDeviceName(d, t(meta.label));
  const expiry = domainExpiry(d);
  const detail =
    d.type === "site"
      ? d.location || d.description
      : expiry
        ? `${t(expiry.state === "expired" ? "Expiré le" : "Expire le")} ${expiry.date.toLocaleDateString(language === "fr" ? "fr-FR" : "en-GB")}`
        : // The model is shown on the right (cardMetric), never in the IP's place.
          cardAddress(d) || d.description || d.location;
  const metric = d.type === "site" ? `${data.memberCount || 0} ${t("équipement(s)")}` : d.type === "hypervisor" ? "" : t(cardMetric(d));
  // The IP / VLAN line, kept under the services even when empty.
  const bottomRow = d.type !== "hypervisor" && (cardHasInfo(d) || !!d.services?.length);
  // A free object shows its own type; the others their catalogue label.
  const typeLabel = deviceTypeLabel(d, t);
  const subtitle =
    (d.type === "hypervisor" ? d.model : "") ||
    data.siteName ||
    (displayName.trim().toLocaleLowerCase() === typeLabel.toLocaleLowerCase() ? "" : typeLabel);
  // Internet is drawn as a cloud, globe and name inside, instead of a card.
  if (d.type === "cloud")
    return (
      <div
        className={`device-node network-device device-kind-cloud ${selected ? "is-selected" : ""} ${d.locked ? "is-locked" : ""}`}
        title={t(meta.label)}
      >
        <EquipmentHandles name={displayName} box={box} />
        <NodeSilhouette outline={internetShape} />
        {/* Globe and name only: carrier, offer and logo are documented on each access link. */}
        <div className="internet-content">
          {/* Locked: the same badge as on the cards, on the globe's corner. */}
          <span className="node-picture">
            <NetworkSymbol type="cloud" className="internet-globe" />
            {d.locked && (
              <span className="node-lock card-lock" title={t("Position verrouillée")} aria-label={t("Position verrouillée")}>
                <LockKeyhole size={11} />
              </span>
            )}
          </span>
          <strong className="diagram-name" title={displayName}>
            {displayName}
          </strong>
        </div>
      </div>
    );
  // A site follows Internet: an outline instead of a card, the pictogram (or logo) and name centred.
  if (d.type === "site")
    return (
      <div
        className={`device-node network-device device-kind-site ${selected ? "is-selected" : ""} ${d.locked ? "is-locked" : ""}`}
        title={[t(meta.label), d.location, d.description].filter(Boolean).join(" · ")}
      >
        <EquipmentHandles name={displayName} box={box} />
        <NodeSilhouette outline={siteShape} />
        <div className="site-content">
          <span className="node-picture site-picture">
            {data.icon ? (
              <img className="site-logo" src={data.icon.dataUrl} alt={`${data.icon.name} logo`} title={data.icon.name} />
            ) : (
              <NetworkSymbol type="site" className="site-symbol" />
            )}
            {d.locked && (
              <span className="node-lock card-lock" title={t("Position verrouillée")} aria-label={t("Position verrouillée")}>
                <LockKeyhole size={11} />
              </span>
            )}
          </span>
          <strong className="diagram-name" title={displayName}>
            {displayName}
          </strong>
          {detail && (
            <span className="site-address" title={detail}>
              {detail}
            </span>
          )}
          {metric && <span className="site-summary">{metric}</span>}
        </div>
      </div>
    );
  const vmLine = [formatIpMask(d.ip, d.mask), d.vlan && `VLAN ${d.vlan}`].filter(Boolean).join(" · ") || d.model || d.description;
  if (d.type === "vm" && d.hostId)
    return (
      <div className={`device-node network-device vm-child ${selected ? "is-selected" : ""}`}>
        <EquipmentHandles name={displayName} box={box} />
        <NetworkSymbol type={d.type} />
        <AdminLink device={d} />
        <span className="vm-child-copy">
          <strong title={d.name}>{displayName}</strong>
          {/* IP and VLAN first; the model or description when neither is set. */}
          {vmLine && <small title={vmLine}>{vmLine}</small>}
        </span>
        {data.icon && <img className="equipment-brand-logo" src={data.icon.dataUrl} alt={`${data.icon.name} logo`} title={data.icon.name} />}
      </div>
    );
  return (
    <div
      className={`device-node network-device device-kind-${d.type} ${d.status ? `status-${d.status}` : ""} ${selected ? "is-selected" : ""} ${d.locked ? "is-locked" : ""}`}
      style={{ "--device-color": meta.color } as React.CSSProperties}
    >
      <EquipmentHandles name={displayName} box={box} />
      <CardFlags device={d} outside={data.outside} />
      {/* A box's mode, on the top edge at the left: the model keeps its place at the bottom. */}
      {d.type === "box" && d.boxMode && (
        <span className="card-flags card-flags-left">
          <span className="card-flag">{t(boxModeLabels[d.boxMode])}</span>
        </span>
      )}
      <div
        className={`diagram-equipment ${data.icon ? "has-brand-logo" : ""}`}
        title={[typeLabel, data.siteName, d.model, d.ip].filter(Boolean).join(" · ")}
      >
        <div className="equipment-card-header">
          <span className="equipment-card-symbol">
            <NetworkSymbol type={d.type} />
            {/* Connected over Wi-Fi: a badge on the opposite corner (no cable is drawn for Wi-Fi). */}
            {d.wireless && (
              <span className="card-wifi" title={t("Connecté en Wi-Fi")} aria-label={t("Connecté en Wi-Fi")}>
                <Wifi size={11} />
              </span>
            )}
            <AdminLink device={d} />
            {/* A badge on the pictogram's corner: always free, whatever the card shows on the right. */}
            {d.locked && (
              <span className="node-lock card-lock" title={t("Position verrouillée")} aria-label={t("Position verrouillée")}>
                <LockKeyhole size={11} />
              </span>
            )}
          </span>
          <div className="equipment-card-identity">
            <strong className="diagram-name" title={displayName || t("Sans nom")}>
              {displayName || t("Sans nom")}
            </strong>
            {/* No bottom line (two-square card): the model sits on the right of the type's line,
                so the name keeps its whole line. */}
            {!bottomRow && d.model.trim() && d.type !== "hypervisor" ? (
              <span className="equipment-card-subline">
                {subtitle && (
                  <span className="equipment-card-subtitle" title={subtitle}>
                    {subtitle}
                  </span>
                )}
                <span className="equipment-card-corner-model" title={d.model}>
                  {d.model}
                </span>
              </span>
            ) : (
              subtitle && (
                <span className="equipment-card-subtitle" title={subtitle}>
                  {subtitle}
                </span>
              )
            )}
          </div>
          {data.icon && <img className="equipment-brand-logo" src={data.icon.dataUrl} alt={`${data.icon.name} logo`} title={data.icon.name} />}
          {d.type === "hypervisor" && (
            <button
              type="button"
              className="vm-collapse-toggle nodrag nopan"
              disabled={data.readOnly}
              aria-label={d.vmCollapsed ? t("Développer les machines virtuelles") : t("Réduire les machines virtuelles")}
              title={d.vmCollapsed ? t("Développer les machines virtuelles") : t("Réduire les machines virtuelles")}
              onClick={(event) => {
                event.stopPropagation();
                data.onToggleVMs?.(d.id);
              }}
            >
              {d.vmCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
              {data.vmCount} VM
            </button>
          )}
        </div>
        {!!d.services?.length && d.type !== "hypervisor" && <ServiceBadges services={d.services} icons={data.serviceIcons ?? {}} />}
        {d.type === "hypervisor" && !d.vmCollapsed && (
          <div className="hypervisor-content" aria-hidden="true">
            {!data.vmCount && <span>{t("Déposez une VM ici")}</span>}
          </div>
        )}
        {d.type === "hypervisor" && (
          <div className="hypervisor-tools nodrag nopan">
            {selected && (
              <button
                type="button"
                aria-label={t("Ajouter une VM")}
                title={t("Ajouter une VM")}
                disabled={data.readOnly}
                onClick={(e) => {
                  e.stopPropagation();
                  data.onAddVM?.(d.id);
                }}
              >
                <Plus size={14} />
              </button>
            )}
            {!d.vmCollapsed && data.vmCount > VM_PAGE_SIZE && (
              <>
                <button
                  type="button"
                  aria-label={t("VM précédentes")}
                  disabled={data.readOnly || !data.vmPage}
                  onClick={(e) => {
                    e.stopPropagation();
                    data.onVMPage?.(d.id, (data.vmPage ?? 0) - 1);
                  }}
                >
                  <ChevronLeft size={14} />
                </button>
                <span>
                  {(data.vmPage ?? 0) + 1} / {Math.ceil(data.vmCount / VM_PAGE_SIZE)}
                </span>
                <button
                  type="button"
                  aria-label={t("VM suivantes")}
                  disabled={data.readOnly || (data.vmPage ?? 0) + 1 >= Math.ceil(data.vmCount / VM_PAGE_SIZE)}
                  onClick={(e) => {
                    e.stopPropagation();
                    data.onVMPage?.(d.id, (data.vmPage ?? 0) + 1);
                  }}
                >
                  <ChevronRight size={14} />
                </button>
              </>
            )}
          </div>
        )}
        {/* The bottom row keeps its place under the services even when it is empty. */}
        {bottomRow && (
          <div className="equipment-card-info">
            {detail && (
              <span className={`diagram-detail ${expiry ? `expiry-${expiry.state}` : ""}`} title={detail}>
                {detail}
              </span>
            )}
            {metric && (
              <span className="equipment-card-metric" title={metric}>
                {metric}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
export function ContainerNode({ data, selected }: NodeProps<Node<{ name: string; color: string; locked: boolean }, "container">>) {
  return (
    <div
      className={`container-node ${selected ? "is-selected" : ""} ${data.locked ? "is-locked" : ""}`}
      style={{ borderColor: data.color, background: `${data.color}08` }}
    >
      <span style={{ "--zone-color": data.color } as React.CSSProperties}>{data.name}</span>
      {data.locked && <LockKeyhole className="container-lock" size={14} aria-label={t("Position verrouillée")} />}
    </div>
  );
}

/** The drawn outline that replaces the card frame of Internet and of a site. */
/** The way to a device's administration page, on the corner of its pictogram. */
function AdminLink({ device }: { device: Device }) {
  const url = adminLink(device);
  if (!url) return null;
  const label = t("Ouvrir l’administration");
  return (
    <a
      className="card-admin nodrag nopan"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} : ${device.name}`}
      title={`${label} : ${url}`}
      onClick={(event) => event.stopPropagation()}
    >
      <ArrowUpRight size={12} strokeWidth={2.4} />
    </a>
  );
}

function NodeSilhouette({ outline }: { outline: string }) {
  return (
    <svg className="node-silhouette" viewBox={`0 0 ${NODE_SHAPE_BOX.width} ${NODE_SHAPE_BOX.height}`} preserveAspectRatio="none" aria-hidden="true">
      {/* Drawn first and wider: the card hides its inner half, the rest rings the shape when selected. */}
      <path className="node-halo" d={outline} vectorEffect="non-scaling-stroke" />
      <path className="node-outline" d={outline} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Where the card stands on the diagram and its size: its connection points follow the grid. */
type CardBox = { x: number; y: number; width: number; height: number };

/**
 * The four connection points, where cables attach: each side's middle brought onto the nearest
 * line of the grid (`anchor`), so the points sit where the routed cables end.
 */
function EquipmentHandles({ name, box }: { name: string; box: CardBox }) {
  const place = (side: Side): React.CSSProperties => {
    const point = anchor(box, side, box);
    return side === "left" || side === "right" ? { top: point.y - box.y } : { left: point.x - box.x };
  };
  return (
    [
      ["top", Position.Top],
      ["right", Position.Right],
      ["bottom", Position.Bottom],
      ["left", Position.Left],
    ] as const
  ).map(([id, position]) => (
    <Handle key={id} type="source" id={id} position={position} style={place(id)} aria-label={`${t("Connecter")} ${name} · ${id}`} />
  ));
}

/** Badges on the card, every one shown whole: the card is as wide as they need (`servicesWidth`). */
function ServiceBadges({ services, icons }: { services: NonNullable<Device["services"]>; icons: Record<string, CustomIcon> }) {
  return (
    <ul className="equipment-services" aria-label={t("Services et applications")}>
      {services.map((service) => (
        <li key={service.id} title={service.name}>
          {icons[service.id] && <img src={icons[service.id].dataUrl} alt="" />}
          <span>{service.name}</span>
        </li>
      ))}
    </ul>
  );
}

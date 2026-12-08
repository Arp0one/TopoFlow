import { ArrowUp, Globe, Zap } from "lucide-react";
import { t } from "../../i18n";

/** What the colours and marks of the ports and cables mean, under a rack. */
export function RackPortLegend() {
  return (
    <p className="rack-port-legend" aria-label={t("Légende des ports")}>
      <span>
        <i className="legend-port free" />
        {t("Libre")}
      </span>
      {/* A connected port is coloured by its speed, as on UniFi switches. */}
      {(
        [
          ["100m", "10/100M"],
          ["1g", "1G"],
          ["mgig", "2.5G / 5G"],
          ["10g", "10G"],
          ["25g", "25G"],
          ["40g", "40G"],
        ] as const
      ).map(([speed, label]) => (
        <span key={speed}>
          <i className="legend-port connected" data-speed={speed} />
          {label}
        </span>
      ))}
      <span>
        <i className="legend-cable" />
        {t("Câble : couleur de la vitesse du lien")}
      </span>
      <span>
        <i className="legend-cable is-dashed" />
        {t("Fibre (pointillés)")}
      </span>
      <span>
        <ArrowUp size={11} strokeWidth={3} />
        {t("Uplink")}
      </span>
      <span>
        <Zap size={11} strokeWidth={2.6} />
        PoE
      </span>
      <span>
        <Globe size={11} strokeWidth={2.6} />
        {t("Internet / WAN")}
      </span>
    </p>
  );
}

import { t } from "../i18n";
import { CircleHelp, Scale } from "lucide-react";
import type { Workspace } from "./exportActions";

function WorkspaceIcon({ kind }: { kind: Workspace }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (kind === "topology")
    return (
      <svg {...common}>
        <path d="M6.5 5.5h7M5.6 7.2l3.3 5.1M14.4 7.2l-3.3 5.1" />
        <circle cx="4.5" cy="5.5" r="2" fill="var(--surface)" />
        <circle cx="15.5" cy="5.5" r="2" fill="var(--surface)" />
        <circle cx="10" cy="14" r="2" fill="var(--surface)" />
      </svg>
    );
  if (kind === "racks")
    return (
      <svg {...common}>
        <rect x="4.25" y="2.5" width="11.5" height="15" rx="1.8" />
        <path d="M5 7h10M5 11.5h10M5 16h10" />
        <path d="M6.3 4.8h.1M6.3 9.25h.1M6.3 13.75h.1" strokeWidth="2.1" />
      </svg>
    );
  if (kind === "addressing")
    return (
      <svg {...common}>
        <rect x="3" y="3" width="14" height="14" rx="1.8" />
        <path d="M6.2 7h.1M6.2 10h.1M6.2 13h.1" strokeWidth="2.1" />
        <path d="M8.8 7H14M8.8 10H14M8.8 13h3" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M3 3h14v5h-5v4h5v5H9v-3H3z" />
      <path d="M9 3v5h3M3 9h4v5M9 12h3" />
    </svg>
  );
}

export function WorkspaceRail({
  active,
  onChange,
  onHelp,
  onLegal,
}: {
  active: Workspace;
  onChange: (workspace: Workspace) => void;
  onHelp: () => void;
  onLegal: () => void;
}) {
  const items = [
    ["topology", t("Topologie"), "topology"],
    ["racks", t("Baies"), "racks"],
    ["plans", t("Plans"), "plans"],
    ["addressing", t("Adressage"), "addressing"],
  ] as const;
  return (
    <aside className="workspace-rail" aria-label={t("Espaces de travail")}>
      <nav className="workspace-rail-main">
        {items.map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            className={`workspace-rail-item ${active === id ? "active" : ""}`}
            aria-label={label}
            aria-current={active === id ? "page" : undefined}
            title={label}
            onClick={() => onChange(id)}
          >
            <WorkspaceIcon kind={icon} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <nav className="workspace-rail-bottom" aria-label={t("Outils du projet")}>
        <button className="workspace-rail-item" aria-label={t("Aide et raccourcis")} title={t("Aide et raccourcis")} onClick={onHelp}>
          <CircleHelp size={21} strokeWidth={1.8} />
          <span>{t("Aide")}</span>
        </button>
        <button
          type="button"
          className="workspace-rail-item"
          aria-label={t("Informations légales")}
          title={t("Informations légales")}
          onClick={onLegal}
        >
          <Scale size={21} strokeWidth={1.8} />
          <span>{t("Informations légales")}</span>
        </button>
      </nav>
    </aside>
  );
}

import { useEffect, useRef, useState } from "react";
import { Ban, Image as ImageIcon, Search, X } from "lucide-react";
import { t } from "../../i18n";
import { isDefaultIconId, usesIcon, type CustomIcon, type Project } from "../../domain/model";
import { repository } from "../../persistence/storage";
import { defaultLogos, resolveIcon } from "./defaultLogos";
import { LogoImportButton } from "./LogoImportButton";

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * The one place where a logo is chosen, for a device as for its services: a small window floating
 * under what it changes, with a search, "No logo", "My logos" (imported in this project, or in
 * another project of this browser) with deletion, the bundled logos and the import. Names show as
 * tooltips; a single imported logo is chosen straight away. A choice, a click outside or Escape
 * closes it, Escape without leaving the device.
 */
export function LogoChoice({
  value,
  project,
  commit,
  label,
  onChange,
  onClose,
}: {
  value?: string;
  project: Project;
  commit: (fn: (p: Project) => Project) => void;
  label: string;
  onChange: (iconId: string | undefined) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      // The button that opened the window toggles it itself: a press on it is not "outside".
      const target = event.target as Element;
      if (!box.current?.contains(target) && !target.closest("[data-logo-trigger]")) onClose();
    };
    // Caught before the editor's shortcuts, where Escape would also clear the selection.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape, true);
    };
  }, [onClose]);
  const [query, setQuery] = useState("");
  const [stored, setStored] = useState<CustomIcon[]>([]);
  const [pendingDelete, setPendingDelete] = useState<CustomIcon>();
  const [importError, setImportError] = useState("");
  useEffect(() => {
    let active = true;
    repository
      .icons()
      .then((icons) => active && setStored(icons))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [project.icons.length]);
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const matches = (name: string, category = "") => words.every((word) => normalize(`${name} ${category}`).includes(word));
  // Bundled logos are listed once, in their own group, even if a copy sits in local storage.
  const library = [...project.icons, ...stored.filter((icon) => !project.icons.some((own) => own.id === icon.id))].filter(
    (icon) => !isDefaultIconId(icon.id),
  );
  const mine = library.filter((icon) => matches(icon.name, icon.category));
  const defaults = defaultLogos.filter((icon) => matches(t(icon.name), icon.category));
  const usage = (id: string) => project.devices.filter((device) => usesIcon(device, id)).length;

  const choose = (icon?: CustomIcon) => {
    // A logo from another project of this browser is copied into this one when chosen.
    // Bundled logos are only referenced, never copied.
    if (icon && !isDefaultIconId(icon.id) && !project.icons.some((own) => own.id === icon.id)) commit((p) => ({ ...p, icons: [...p.icons, icon] }));
    onChange(icon?.id);
  };
  const imported = (icons: CustomIcon[]) => {
    setImportError("");
    commit((p) => ({ ...p, icons: [...p.icons, ...icons] }));
    if (icons.length === 1) onChange(icons[0].id);
  };
  const remove = async (icon: CustomIcon) => {
    setPendingDelete(undefined);
    try {
      await repository.deleteIcon(icon.id);
    } catch {
      /* Not stored on this device yet: removing it from the project is enough. */
    }
    setStored((icons) => icons.filter((item) => item.id !== icon.id));
    commit((p) => ({
      ...p,
      icons: p.icons.filter((item) => item.id !== icon.id),
      devices: p.devices.map((device) =>
        usesIcon(device, icon.id)
          ? {
              ...device,
              iconId: device.iconId === icon.id ? undefined : device.iconId,
              services: device.services?.map((service) => (service.iconId === icon.id ? { ...service, iconId: undefined } : service)),
            }
          : device,
      ),
    }));
  };

  const option = (icon: CustomIcon | undefined, name: string, content: React.ReactNode, extra = "") => (
    <button
      key={icon?.id ?? "none"}
      type="button"
      role="radio"
      aria-checked={value === icon?.id}
      aria-label={name}
      title={name}
      className={`logo-option ${extra}`}
      onClick={() => choose(icon)}
    >
      {content}
    </button>
  );
  return (
    <div className="logo-choice" ref={box} role="dialog" aria-label={label}>
      <div className="logo-choice-head">
        <label className="logo-picker-search">
          <Search size={14} aria-hidden="true" />
          <input
            // Opened by a click: ready to search.
            autoFocus
            aria-label={t("Rechercher un logo")}
            placeholder={t("Rechercher un logo")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <LogoImportButton project={project} onImported={imported} onError={setImportError} />
      </div>
      {importError && (
        <p className="logo-import-error" role="alert">
          {t(importError)}
        </p>
      )}
      <div className="logo-picker" role="radiogroup" aria-label={label}>
        {/* "No logo" only clears a choice: hidden while nothing is chosen, to save room. */}
        {value && option(undefined, t("Aucun logo"), <Ban size={15} strokeWidth={1.7} aria-hidden="true" />, "logo-option-none")}
        {library.length > 0 && <p className="logo-picker-group">{t("Mes logos")}</p>}
        {mine.map((icon) => (
          <span key={icon.id} className="logo-option-wrap">
            {option(icon, icon.name, <img src={icon.dataUrl} alt="" />)}
            <button
              type="button"
              className="logo-option-delete"
              aria-label={`${t("Supprimer le logo")} ${icon.name}`}
              title={`${t("Supprimer le logo")} ${icon.name}`}
              onClick={() => setPendingDelete(icon)}
            >
              <X size={8} strokeWidth={3} aria-hidden="true" />
            </button>
          </span>
        ))}
        {library.length > 0 && !mine.length && <p className="logo-picker-empty">{t("Aucun logo correspondant.")}</p>}
        <p className="logo-picker-group">{t("Logos par défaut")}</p>
        {defaults.map((icon) => option(icon, t(icon.name), <img src={icon.dataUrl} alt="" />))}
        {!defaults.length && <p className="logo-picker-empty">{t("Aucun logo correspondant.")}</p>}
      </div>
      {pendingDelete && (
        <div className="logo-delete-confirm" role="alertdialog" aria-label={t("Supprimer le logo")}>
          {/* Deleting also removes the logo from this browser's shared library: always confirmed. */}
          <span>
            {usage(pendingDelete.id) ? (
              <>
                {t("Ce logo est utilisé par")} {usage(pendingDelete.id)} {t(usage(pendingDelete.id) === 1 ? "équipement" : "équipements")}.{" "}
                {t("Ils reprendront leur icône.")}
              </>
            ) : (
              <>
                {t("Supprimer le logo")} « {pendingDelete.name} » ?
              </>
            )}
          </span>
          <div>
            <button type="button" className="secondary" onClick={() => setPendingDelete(undefined)}>
              {t("Annuler")}
            </button>
            <button type="button" className="logo-delete-yes" onClick={() => void remove(pendingDelete)}>
              {t("Supprimer")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The device's logo: its thumbnail and a button opening the logo choice. */
export function LogoPicker({
  value,
  project,
  commit,
  onChange,
}: {
  value?: string;
  project: Project;
  commit: (fn: (p: Project) => Project) => void;
  onChange: (iconId: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const icon = resolveIcon(project, value);
  return (
    <div className="field logo-field">
      <span>Logo</span>
      <div className="logo-field-row">
        <span className="logo-field-thumb" aria-hidden="true">
          {icon ? <img src={icon.dataUrl} alt="" /> : <ImageIcon size={16} strokeWidth={1.6} />}
        </span>
        <span className="logo-field-name">{icon ? t(icon.name) : t("Aucun logo")}</span>
        <button type="button" className="secondary" data-logo-trigger aria-expanded={open} onClick={() => setOpen(!open)}>
          {t(icon ? "Changer le logo" : "Choisir un logo")}
        </button>
      </div>
      {open && (
        <LogoChoice
          value={value}
          project={project}
          commit={commit}
          label={t("Logo de l’équipement")}
          onChange={(iconId) => {
            onChange(iconId);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

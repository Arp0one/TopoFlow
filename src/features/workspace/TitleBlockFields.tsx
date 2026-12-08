import { t } from "../../i18n";
import type { Project } from "../../domain/model";
import { Field } from "../../shared/ui/Fields";
import { MiniSwitch } from "../../shared/ui/MiniSwitch";

/**
 * Discreet settings of the band under PNG and PDF exports, saved with the project: the title
 * block, and the automatic legend, on by default and independent of the title.
 */
export function TitleBlockFields({
  project,
  commit,
  readOnly,
}: {
  project: Project;
  commit: (update: (p: Project) => Project) => void;
  readOnly: boolean;
}) {
  const block = project.titleBlock;
  const set = (patch: Partial<Project["titleBlock"]>) => commit((p) => ({ ...p, titleBlock: { ...p.titleBlock, ...patch } }));
  return (
    <fieldset className="title-block" disabled={readOnly}>
      <div className="title-block-head">
        <MiniSwitch checked={block.enabled} label={t("Ajouter le titre et la date")} onChange={(enabled) => set({ enabled })} />
        <small>{t("Titre, date, version et auteur sous les PNG et PDF")}</small>
      </div>
      {block.enabled && (
        <div className="title-block-body">
          <div className="title-block-title">
            <Field label={t("Titre")} value={block.title} placeholder={project.name} onChange={(title) => set({ title })} />
          </div>
          <Field label={t("Version")} value={block.version} placeholder="1.0" onChange={(version) => set({ version })} />
          <Field label={t("Auteur")} value={block.author} onChange={(author) => set({ author })} />
        </div>
      )}
      <div className="title-block-head">
        <MiniSwitch checked={block.legend} label={t("Ajouter la légende")} onChange={(legend) => set({ legend })} />
        <small>{t("Les équipements et les liaisons présents, sous les PNG et PDF")}</small>
      </div>
    </fieldset>
  );
}

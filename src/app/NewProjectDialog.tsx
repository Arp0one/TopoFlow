import { nameCounterLevel, PROJECT_NAME_MAX_LENGTH, projectNameError } from "../domain/projectName";
import { t } from "../i18n";
import { useState } from "react";
import { Plus } from "lucide-react";
import { blankProject, type Project } from "../domain/model";
import { Modal } from "../shared/ui/Modal";

export function NewProjectDialog({
  readOnly,
  projectIcons,
  onClose,
  onCreate,
}: {
  readOnly: boolean;
  projectIcons: Project["icons"];
  onClose: () => void;
  onCreate: (project: Project) => unknown;
}) {
  const [name, setName] = useState("nouveau-projet");
  const [touched, setTouched] = useState(false);
  const validationError = projectNameError(name);
  return (
    <Modal title={t("Nouveau projet")} onClose={onClose}>
      <form
        className="modal-body"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (readOnly) return;
          setTouched(true);
          if (validationError) return;
          void onCreate(blankProject(name, projectIcons));
        }}
      >
        <label className="field">
          <span>{t("Nom du projet")}</span>
          {/* The counter shows the length against the limit, which typing cannot pass. */}
          <span className="new-project-name">
            <input
              autoFocus
              required
              maxLength={PROJECT_NAME_MAX_LENGTH}
              aria-invalid={touched && !!validationError}
              aria-describedby={`new-project-name-counter ${touched && validationError ? "project-name-help project-name-error" : "project-name-help"}`}
              autoComplete="off"
              spellCheck={false}
              value={name}
              onBlur={() => setTouched(true)}
              onChange={(event) => {
                setName(event.target.value);
                setTouched(true);
              }}
            />
            <span id="new-project-name-counter" aria-hidden="true" className={`project-title-counter ${nameCounterLevel(name.length)}`}>
              {name.length}/{PROJECT_NAME_MAX_LENGTH}
            </span>
          </span>
        </label>
        <p id="project-name-help" className="muted">
          {t("1 à 40 caractères : lettres, chiffres, tirets et underscores. Aucun espace.")}
        </p>
        {touched && validationError && (
          <p id="project-name-error" className="field-error" role="alert">
            {t(validationError)}
          </p>
        )}
        <p className="muted">{t("Votre projet actuel reste enregistré sur cet appareil.")} </p>
        <button className="primary" type="submit" disabled={readOnly}>
          <Plus size={16} /> {t("Créer le projet")}{" "}
        </button>
      </form>
    </Modal>
  );
}

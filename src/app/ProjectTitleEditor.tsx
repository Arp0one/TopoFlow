import { nameCounterLevel, PROJECT_NAME_MAX_LENGTH, projectNameError } from "../domain/projectName";
import { t } from "../i18n";
import { useState, useEffect, type ReactNode } from "react";
import { FolderOpen, Pencil } from "lucide-react";

/**
 * The project zone of the header: a button to change project, then the inline project name, then
 * the save status (children). A pencil hints the name is editable on hover, long names end with
 * "…". While editing, a character counter replaces the pencil and typing stops at the limit.
 */
export function ProjectTitleEditor({
  projectName,
  disabled,
  onCommit,
  onOpenProjects,
  children,
}: {
  projectName: string;
  disabled: boolean;
  onCommit: (name: string) => void;
  onOpenProjects: () => void;
  children?: ReactNode;
}) {
  const [draft, setDraft] = useState(projectName);
  const [validationError, setValidationError] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setDraft(projectName);
    setValidationError("");
  }, [projectName]);

  const errorId = "header-project-name-error";
  const counterId = "header-project-name-counter";
  const length = draft.length;
  const level = nameCounterLevel(length);
  return (
    <div className="project-title">
      <button type="button" className="project-switch" aria-label={t("Mes projets")} title={t("Mes projets")} onClick={onOpenProjects}>
        <FolderOpen size={16} aria-hidden="true" />
      </button>
      <span className="project-title-field" data-value={draft}>
        <input
          aria-label={t("Nom du projet")}
          title={disabled ? draft : `${draft} · ${t("Cliquer pour renommer")}`}
          aria-invalid={!!validationError}
          aria-describedby={[editing && counterId, validationError && errorId].filter(Boolean).join(" ") || undefined}
          maxLength={PROJECT_NAME_MAX_LENGTH}
          // Width comes from the field's hidden copy of the name, not from the default 20 characters.
          size={1}
          value={draft}
          disabled={disabled}
          onChange={(event) => {
            const value = event.target.value;
            setDraft(value);
            setValidationError(projectNameError(value) || "");
          }}
          onFocus={() => setEditing(true)}
          onBlur={() => {
            setEditing(false);
            if (draft === projectName) {
              setValidationError("");
              return;
            }
            const invalid = projectNameError(draft);
            if (invalid) {
              setDraft(projectName);
              setValidationError("");
              return;
            }
            setValidationError("");
            onCommit(draft);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              setDraft(projectName);
              setValidationError("");
              event.currentTarget.blur();
            }
          }}
        />
        {editing ? (
          <span id={counterId} className={`project-title-counter ${level}`}>
            {length}/{PROJECT_NAME_MAX_LENGTH}
            <span className="sr-only"> {t("caractères")}</span>
          </span>
        ) : (
          !disabled && <Pencil className="project-title-pencil" size={13} aria-hidden="true" />
        )}
      </span>
      {children}
      {validationError && (
        <span id={errorId} className="project-name-error" role="alert">
          {t(validationError)}
        </span>
      )}
    </div>
  );
}

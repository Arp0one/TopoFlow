import { useCallback, useEffect, useRef, useState } from "react";
import { AddressingWorkspace } from "../features/addressing/AddressingWorkspace";
import { PlansWorkspace } from "../features/plans/PlansWorkspace";
import { RackWorkspace } from "../features/racks/RackWorkspace";
import { QuickSearch } from "../features/topology/QuickSearch";
import type { Selection } from "../features/topology/selection";
import { noFilters, type TopologyFilters } from "../domain/topologyFilters";
import { resetLanguage, t, useLanguage } from "../i18n";
import { requestPersistentStorage } from "../persistence/backup";
import { fileSavingSupported } from "../persistence/projectFile";
import { HelpDialog } from "../shared/ui/HelpDialog";
import { LegalPage } from "../shared/ui/LegalPage";
import { useProject } from "../state/useProject";
import { AppHeader } from "./AppHeader";
import { useBackupReminder } from "./BackupReminder";
import { ConflictDialogs } from "./ConflictDialogs";
import { ExportDialog } from "./ExportDialog";
import type { Workspace } from "./exportActions";
import { HistoryDialog } from "./HistoryDialog";
import { NewProjectDialog } from "./NewProjectDialog";
import { PresentationLayer } from "./PresentationLayer";
import { ProjectsDialog } from "./ProjectsDialog";
import { SaveStatus } from "./SaveStatus";
import { Toast } from "./Toast";
import { TopologyWorkspace } from "./TopologyWorkspace";
import { UpdateBanner } from "./UpdateBanner";
import { useDeviceFocus } from "./useDeviceFocus";
import { useKeyboardShortcuts, useSearchShortcut } from "./useKeyboardShortcuts";
import { useReadMode, useSessionValue, useTheme } from "./usePreferences";
import { usePresentation } from "./usePresentation";
import { useProjectExport } from "./useProjectExport";
import { useProjectFile } from "./useProjectFile";
import { useProjectOpening } from "./useProjectOpening";
import { useReadOnlyGuard } from "./useReadOnlyGuard";
import { useToastMessages } from "./useToastMessages";
import { useTopologyEditing } from "./useTopologyEditing";
import { useTopologyPanels } from "./useTopologyPanels";
import { useWorkspaceTitle } from "./useWorkspaceTitle";
import { WorkspaceRail } from "./WorkspaceRail";

type Modal = "projects" | "new" | "export" | "help" | "legal" | "history";

function LoadingScreen() {
  return (
    <div className="loading">
      <img className="brand-symbol" src="/logos/topoflow/topoflow-logo.png" width="44" height="44" alt="" />
      <h1>TopoFlow</h1>
      <p>{t("Ouverture de votre espace…")}</p>
    </div>
  );
}

/** The coordinator: it holds what the workspaces share and connects them; the work is in its hooks. */
export function Editor() {
  const language = useLanguage();
  const store = useProject();
  const { project, open, reset, save, ready, saveState, error, setError: setProjectError, canUndo, canRedo } = store;
  const { notice, version: toastVersion, setError, setNotice } = useToastMessages(setProjectError);

  /** Bumped to frame the whole diagram again ("Ajuster à la vue"). */
  const [fitToken, setFitToken] = useState(0);
  const frameDiagram = useCallback(() => setFitToken((token) => token + 1), []);
  const [readPreference, toggleReadOnly] = useReadMode();
  // Presentation mode: full screen, diagram only, read-only (the stored preference is untouched).
  const { presenting, start: startPresenting, stop: stopPresentation } = usePresentation(frameDiagram);
  const readOnly = readPreference || presenting;
  const { commit, updateView, undo, redo } = useReadOnlyGuard(store, readOnly);

  const [selection, setSelection] = useState<Selection>({ nodes: [] });
  const clearSelection = useCallback(() => setSelection({ nodes: [] }), []);
  // The open plan, rack and workspace survive a reload of the page (per browser tab).
  const [activePlanId, setActivePlanId] = useSessionValue<string>("topoflow-active-plan", "");
  const [activeRackId, setActiveRackId] = useSessionValue<string>("topoflow-active-rack", "");
  const [workspace, setWorkspace] = useSessionValue<Workspace>("topoflow-workspace", "topology", (value) =>
    ["topology", "racks", "plans", "addressing"].includes(value),
  );
  useWorkspaceTitle(workspace, language);
  const [filters, setFilters] = useState<TopologyFilters>(noFilters);
  const [searchOpen, setSearchOpen] = useState(false);
  useSearchShortcut(useCallback(() => setSearchOpen(true), []));
  const [modal, setModal] = useState<Modal | null>(null);
  const closeModal = () => setModal(null);
  const panels = useTopologyPanels();
  // The two views of the diagram do not cover the same area.
  const { setInspector, showInspector } = panels;
  const [theme, setTheme] = useTheme();
  const backup = useBackupReminder(project);
  const importRef = useRef<HTMLInputElement>(null);
  const chooseImport = () => importRef.current?.click();

  useEffect(() => {
    if (ready && project.devices.length) void requestPersistentStorage();
  }, [ready, project.devices.length]);

  const revealDevice = useCallback(
    (id: string) => {
      setWorkspace("topology");
      setSearchOpen(false);
      setSelection({ nodes: [id] });
      setInspector(true);
    },
    [setInspector, setWorkspace],
  );
  const focusDevice = useDeviceFocus({
    project,
    workspaceOpen: workspace === "topology",
    layer: panels.layer,
    setLayer: panels.setLayer,
    filters,
    clearFilters: setFilters,
    reveal: revealDevice,
  });
  const editing = useTopologyEditing({ project, commit, selection, setSelection, showInspector, setError, setNotice });
  const { duplicate, remove } = editing;

  const projectFile = useProjectFile(project, saveState === "Enregistré sur cet appareil");
  const fileFailed = useCallback(() => setError("Enregistrement dans un fichier impossible."), [setError]);
  const { projects, unreadableProjects, showProjects, openProject, openFromFile, importFile } = useProjectOpening({
    readOnly,
    open,
    save,
    attachFile: projectFile.attach,
    onOpened: () => {
      clearSelection();
      closeModal();
      frameDiagram();
    },
    onListed: () => setModal("projects"),
    setError,
    setNotice,
  });
  const { exportTarget, setExportTarget, rackPdf, setRackPdf, redact, setRedact, views, setViews, busy, exportAs, aimAtWhatIsShown } =
    useProjectExport({
      project,
      workspace,
      activePlanId,
      activeRackId,
      language,
      layer: panels.layer,
      setLayer: panels.setLayer,
      selection,
      setSelection,
      setNotice,
      setError,
    });

  /** Ctrl / ⌘ S: the browser copy, then the project's file; a JSON download where files cannot be written. */
  const saveShortcut = async () => {
    if (!fileSavingSupported()) {
      await exportAs("json");
      return;
    }
    await save();
    await projectFile.saveNow().catch(fileFailed);
  };
  useKeyboardShortcuts({ undo, redo, duplicate, save: saveShortcut, remove, clearSelection });

  /** Forgets everything: data of this browser, and preferences back to a first visit. */
  const eraseAllData = async () => {
    await reset();
    setTheme(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    resetLanguage();
    clearSelection();
    closeModal();
    setNotice("Toutes les données TopoFlow de ce navigateur ont été effacées.");
  };

  if (!ready) return <LoadingScreen />;
  return (
    <div className={`app ${presenting ? "is-presenting" : ""}`} data-save-state={saveState} data-mode={readOnly ? "read" : "edit"}>
      <AppHeader
        projectName={project.name}
        readOnly={readOnly}
        saveStatus={
          <SaveStatus
            state={saveState}
            fileStatus={projectFile.status}
            fileName={projectFile.name}
            backupDue={backup.due}
            onChooseFile={() => void projectFile.chooseFile().catch(fileFailed)}
            onOpenFile={() => void openFromFile()}
            onUnlink={() => void projectFile.unlink()}
            onReconnect={() => void projectFile.reconnect().catch(fileFailed)}
            onFileChanged={() => projectFile.ask(true)}
          />
        }
        onRename={(name) => commit((current) => ({ ...current, name }))}
        onOpenProjects={() => void showProjects()}
        onSearch={() => setSearchOpen(true)}
        onToggleReadOnly={toggleReadOnly}
        onPresent={() => {
          clearSelection();
          startPresenting();
        }}
        theme={theme}
        onThemeChange={setTheme}
        backupDue={backup.due}
        editsSinceBackup={backup.edits}
        onExport={() => {
          aimAtWhatIsShown();
          setModal("export");
        }}
      />
      <PresentationLayer
        presenting={presenting}
        layer={panels.layer}
        setLayer={panels.setLayer}
        project={project}
        workspace={workspace}
        activePlanId={activePlanId}
        activeRackId={activeRackId}
        selection={selection}
        setSelection={setSelection}
        onStop={stopPresentation}
      />
      {!presenting && <UpdateBanner />}
      <Toast
        message={error || notice}
        error={!!error}
        version={toastVersion}
        onClose={() => {
          setError("");
          setNotice("");
        }}
      />
      <div className="app-workspace-shell">
        <WorkspaceRail
          active={workspace}
          onChange={(next) => {
            setWorkspace(next);
            clearSelection();
          }}
          onHelp={() => setModal("help")}
          onLegal={() => setModal("legal")}
        />
        <div className="app-workspace-content">
          {workspace === "topology" ? (
            <TopologyWorkspace
              project={project}
              readOnly={readOnly}
              selection={selection}
              setSelection={setSelection}
              commit={commit}
              undo={undo}
              redo={redo}
              canUndo={canUndo}
              canRedo={canRedo}
              updateView={updateView}
              editing={editing}
              panels={panels}
              filters={filters}
              setFilters={setFilters}
              fitToken={fitToken}
              setFitToken={setFitToken}
              onImport={chooseImport}
            />
          ) : workspace === "racks" ? (
            <RackWorkspace project={project} commit={commit} readOnly={readOnly} initialRackId={activeRackId} onActiveRackChange={setActiveRackId} />
          ) : workspace === "plans" ? (
            <PlansWorkspace project={project} commit={commit} readOnly={readOnly} activePlanId={activePlanId} onActivePlanChange={setActivePlanId} />
          ) : (
            <AddressingWorkspace project={project} commit={commit} readOnly={readOnly} onLocate={focusDevice} />
          )}
        </div>
      </div>
      <input
        type="file"
        accept=".json,application/json"
        hidden
        ref={importRef}
        onChange={(event) => {
          if (readOnly) return;
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importFile(file);
        }}
      />
      {modal === "projects" && (
        <ProjectsDialog
          project={project}
          initialProjects={projects}
          initialUnreadable={unreadableProjects}
          readOnly={readOnly}
          language={language}
          onClose={closeModal}
          onNew={() => setModal("new")}
          onImport={chooseImport}
          onOpenFile={() => void openFromFile()}
          onOpen={(p) => void openProject(p)}
          onEraseAll={eraseAllData}
          onHistory={() => setModal("history")}
          onError={setError}
        />
      )}
      {modal === "new" && <NewProjectDialog readOnly={readOnly} projectIcons={project.icons} onClose={closeModal} onCreate={openProject} />}
      {modal === "export" && (
        <ExportDialog
          fileName={projectFile.name}
          project={project}
          workspace={workspace}
          readOnly={readOnly}
          busy={busy}
          backup={backup}
          exportTarget={exportTarget}
          onExportTarget={setExportTarget}
          onActivePlan={setActivePlanId}
          rackPdf={rackPdf}
          onRackPdf={setRackPdf}
          redact={redact}
          onRedact={setRedact}
          views={views}
          onViews={setViews}
          commit={commit}
          onExport={(format) => void exportAs(format)}
          onClose={closeModal}
        />
      )}
      {modal === "history" && (
        <HistoryDialog
          project={project}
          language={language}
          onRestore={(version) => {
            commit(() => version);
            closeModal();
            setNotice("Version restaurée. Ctrl / ⌘ Z pour annuler.");
          }}
          onClose={closeModal}
        />
      )}
      {searchOpen && <QuickSearch project={project} onPick={focusDevice} onClose={() => setSearchOpen(false)} />}
      {modal === "help" && <HelpDialog onClose={closeModal} />}
      {modal === "legal" && <LegalPage onClose={closeModal} />}
      {!presenting && <ConflictDialogs store={store} file={projectFile} setError={setError} setNotice={setNotice} />}
    </div>
  );
}

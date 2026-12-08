import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Keyboard,
  Layers3,
  Lightbulb,
  ListChecks,
  Network,
  Presentation,
  Rocket,
  Server,
  type LucideIcon,
} from "lucide-react";
import { t, useLanguage } from "../../i18n";
import { Modal } from "./Modal";
import captures from "./helpCaptures.json";

/**
 * A help topic: a screenshot of the app (public/help/<language>/<id>.jpg) with numbered markers,
 * and one short sentence per marker, in the same order. Screenshots and marker positions are made
 * by scripts/help-captures.mjs: rerun it when the interface changes, and keep `steps` in the
 * order of that script's markers.
 */
type Topic = { id: string; title: string; icon: LucideIcon; steps: string[]; tip?: string };

const topics: Topic[] = [
  {
    id: "start",
    title: "Démarrer",
    icon: Rocket,
    steps: [
      "Changez d’espace : Topologie, Baies, Plans, Adressage.",
      "Vos projets : créer, ouvrir, importer un JSON.",
      "Édition ou Lecture, pour ne rien modifier par erreur.",
      "Exportez : sauvegarde JSON, PDF, PNG, Excel.",
    ],
    tip: "Ctrl / ⌘ S enregistre le projet dans un fichier de votre ordinateur. Installez TopoFlow depuis la barre d’adresse pour l’ouvrir comme une application, même hors connexion.",
  },
  {
    id: "topology",
    title: "Topologie",
    icon: Network,
    steps: [
      "Glissez un équipement de la bibliothèque sur le schéma.",
      "Tirez un câble d’un bord à l’autre ; cliquez-le pour son type.",
      "Cliquez un équipement : ses propriétés s’affichent ici.",
      "Filtrez par type, site ou VLAN.",
    ],
    tip: "Ctrl / ⌘ K retrouve un équipement par son nom ou son IP.",
  },
  {
    id: "racks",
    title: "Baies",
    icon: Server,
    steps: [
      "Glissez un équipement sur une unité libre de la baie.",
      "Cliquez un port, puis un autre, pour poser un câble.",
      "Les câbles de la baie, par équipement.",
    ],
    tip: "Cliquez un équipement pour régler sa hauteur, ses ports et sa profondeur.",
  },
  {
    id: "plans",
    title: "Plans",
    icon: Layers3,
    steps: [
      "Importez un fond (PNG, JPG ou PDF), puis calibrez l’échelle.",
      "Tracez les murs au crayon ; Échap pour arrêter.",
      "Glissez baies, bornes Wi-Fi et caméras sur le plan.",
      "Affichez les cotes, les champs des caméras et la couverture Wi-Fi estimée.",
    ],
    tip: "Cliquez une borne ou une caméra pour ses réglages : fixation, surface couverte, angle de vue.",
  },
  {
    id: "addressing",
    title: "Adressage",
    icon: ListChecks,
    steps: [
      "Importez les adresses de la topologie, ou saisissez-les.",
      "Une page par VLAN, avec sa plage et sa passerelle.",
      "Modifiez les adresses directement dans le tableau.",
      "Les doublons et adresses hors sous-réseau sont signalés.",
    ],
  },
  {
    id: "present",
    title: "Mode présentation",
    icon: Presentation,
    steps: ["Faites glisser pour tourner la baie en 3D.", "Vues prédéfinies, câbles et zoom.", "Échap ou ce bouton pour quitter."],
    tip: "Le bouton Mode présentation, dans l’en-tête, ouvre l’espace affiché en plein écran.",
  },
  {
    id: "export",
    title: "Sauvegarder",
    icon: Download,
    steps: [
      "Téléchargez le projet : c’est votre sauvegarde, à refaire régulièrement.",
      "Partagez un document à lire ou à imprimer.",
      "Le titre, la date et la version en bas des PNG et PDF.",
    ],
    tip: "Un projet sans sauvegarde disparaît si vous effacez les données du navigateur.",
  },
  { id: "shortcuts", title: "Raccourcis", icon: Keyboard, steps: [] },
];

const shortcuts: [string[], string][] = [
  [["Ctrl / ⌘", "Z"], "Annuler"],
  [["Ctrl / ⌘", "Maj", "Z"], "Rétablir"],
  [["Ctrl / ⌘", "D"], "Dupliquer"],
  [["Suppr"], "Supprimer la sélection"],
  [["Échap"], "Désélectionner"],
  [["Ctrl / ⌘", "S"], "Enregistrer"],
  [["Ctrl / ⌘", "K"], "Rechercher un équipement"],
  [["Espace", "glisser"], "Déplacer la vue"],
];

/** Marker centres per topic, in percent of the screenshot (x, y). */
type Markers = Record<string, number[][]>;

/** The help: one topic at a time, a picture of the app with numbered markers and short steps. */
export function HelpDialog({ onClose }: { onClose: () => void }) {
  const language = useLanguage();
  const [index, setIndex] = useState(0);
  const [highlighted, setHighlighted] = useState<number>();
  const topic = topics[index];
  const markers = (captures.languages as Record<string, Markers>)[language]?.[topic.id] ?? [];
  const go = (next: number) => {
    setIndex((next + topics.length) % topics.length);
    setHighlighted(undefined);
  };
  return (
    <Modal title={t("Prendre en main TopoFlow")} className="help-dialog" wide onClose={onClose}>
      <div className="help-guide">
        <nav className="help-topics" aria-label={t("Sujets de l’aide")}>
          {topics.map((item, itemIndex) => (
            <button
              key={item.id}
              type="button"
              className={itemIndex === index ? "is-active" : ""}
              aria-current={itemIndex === index ? "page" : undefined}
              onClick={() => go(itemIndex)}
            >
              <item.icon size={17} aria-hidden="true" />
              {t(item.title)}
            </button>
          ))}
        </nav>
        <section className="help-topic" aria-labelledby="help-topic-title">
          <h3 id="help-topic-title">{t(topic.title)}</h3>
          {topic.id === "shortcuts" ? (
            <dl className="help-shortcuts">
              {shortcuts.map(([keys, action]) => (
                <div key={action}>
                  <dt>
                    {keys.map((key) => (
                      <kbd key={key}>{t(key)}</kbd>
                    ))}
                  </dt>
                  <dd>{t(action)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <>
              <figure className="help-figure">
                <img
                  src={`/help/${language}/${topic.id}.jpg`}
                  width={captures.width}
                  height={captures.height}
                  alt={t(topic.title)}
                  draggable={false}
                />
                {markers.map(([x, y], markerIndex) => (
                  <span
                    key={markerIndex}
                    className={`help-marker ${highlighted === markerIndex ? "is-highlighted" : ""}`}
                    style={{ left: `${x}%`, top: `${y}%` }}
                    aria-hidden="true"
                  >
                    {markerIndex + 1}
                  </span>
                ))}
              </figure>
              <ol className="help-steps">
                {topic.steps.map((step, stepIndex) => (
                  <li key={step} onPointerEnter={() => setHighlighted(stepIndex)} onPointerLeave={() => setHighlighted(undefined)}>
                    <span className="help-step-number" aria-hidden="true">
                      {stepIndex + 1}
                    </span>
                    {t(step)}
                  </li>
                ))}
              </ol>
            </>
          )}
          {topic.tip && (
            <p className="help-tip">
              <Lightbulb size={16} aria-hidden="true" />
              {t(topic.tip)}
            </p>
          )}
          <div className="help-pager">
            <button type="button" className="secondary" onClick={() => go(index - 1)}>
              <ChevronLeft size={16} aria-hidden="true" />
              {t("Précédent")}
            </button>
            <span>
              {index + 1} / {topics.length}
            </span>
            <button type="button" className="primary" onClick={() => (index === topics.length - 1 ? onClose() : go(index + 1))}>
              {index === topics.length - 1 ? t("Terminer") : t("Suivant")}
              {index < topics.length - 1 && <ChevronRight size={16} aria-hidden="true" />}
            </button>
          </div>
        </section>
      </div>
    </Modal>
  );
}

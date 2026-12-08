import { legalTexts, type LegalPageName } from "../shared/lib/legalTexts";

/**
 * What the site's pages share, written into them by the build (`sitePages` in vite.config.ts): the pages
 * hold `<!-- site:header -->` and `<!-- site:footer -->`, the legal ones also `<!-- site:head -->` and
 * `<!-- site:legal -->`.
 */
type Language = "fr" | "en";
const REPOSITORY = "https://github.com/Arp0one/TopoFlow";
const CONTACT = "contact@topoflow.fr";

const legalPaths: Record<Language, Record<LegalPageName, string>> = {
  fr: {
    legal: "/legal/mentions/",
    privacy: "/legal/confidentialite/",
    cookies: "/legal/cookies/",
    terms: "/legal/cgu/",
    licence: "/legal/licence/",
  },
  en: {
    legal: "/en/legal/notice/",
    privacy: "/en/legal/privacy/",
    cookies: "/en/legal/cookies/",
    terms: "/en/legal/terms/",
    licence: "/en/legal/licence/",
  },
};
/** Licences of the components delivered with the site, written by the build (`thirdPartyLicences`). */
export const THIRD_PARTY_FILE = "legal/third-party-licences.txt";
const homes: Record<Language, string> = { fr: "/", en: "/en/" };
/** Every page but the home page stands in a folder. */
export const folders = ["/app/", "/en/", ...Object.values(legalPaths.fr), ...Object.values(legalPaths.en)];

const words = {
  fr: {
    menu: "Menu principal",
    sections: { topologie: "Topologie", baies: "Baies", plans: "Plans", adressage: "Adressage" },
    start: "Créer mon schéma",
    stars: "étoiles",
    other: "English",
    theme: "Changer de thème",
    about: "Logiciel gratuit de documentation réseau. Sa seule adresse officielle est topoflow.fr.",
    features: "Fonctionnalités",
    project: "Projet",
    code: "Code source",
    issue: "Signaler un problème",
    legal: "Informations légales",
    host: "Hébergé en Suisse par Infomaniak",
    none: "Aucun cookie, aucun suivi",
    licenceText: "Texte de la licence (en anglais, seule version officielle)",
    thirdParty: "Licences des composants tiers",
  },
  en: {
    menu: "Main menu",
    sections: { topologie: "Topology", baies: "Racks", plans: "Floor plans", adressage: "Addressing" },
    start: "Create my diagram",
    stars: "stars",
    other: "Français",
    theme: "Change theme",
    about: "Free network documentation software. Its only official address is topoflow.fr.",
    features: "Features",
    project: "Project",
    code: "Source code",
    issue: "Report a problem",
    legal: "Legal information",
    host: "Hosted in Switzerland by Infomaniak",
    none: "No cookies, no tracking",
    licenceText: "Text of the licence",
    thirdParty: "Licences of third-party components",
  },
};

const sectionLinks = (language: Language, page: LegalPageName | undefined, attributes = "") =>
  Object.entries(words[language].sections).map(([id, name]) => `<a${attributes} href="${page ? homes[language] : ""}#${id}">${name}</a>`);

/** The home page has its start buttons in its own text; the legal pages have theirs here. */
function header(language: Language, page: LegalPageName | undefined) {
  const text = words[language];
  const other: Language = language === "fr" ? "en" : "fr";
  return `<header class="top${page ? " has-start" : ""}">
      <a class="logo" href="${homes[language]}"><img src="/logos/topoflow/topoflow-logo.png" width="34" height="34" alt="" /><span>Topo<b>Flow</b></span></a>
      <nav aria-label="${text.menu}">
        ${sectionLinks(language, page, ' class="inner"').join("\n        ")}
      </nav>${
        page
          ? `
      <a class="open" href="/app/">${text.start}</a>`
          : ""
      }
      <a class="repo" href="${REPOSITORY}" target="_blank" rel="noopener">
        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" fill="currentColor" /></svg>
        <span class="sr">GitHub</span>
        <span class="star" aria-hidden="true"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 .9l2.2 4.5 4.9.7-3.55 3.45.85 4.9L8 12.1l-4.4 2.35.85-4.9L.9 6.1l4.9-.7z" /></svg><i></i></span>
        <span class="stars" hidden><b></b><span class="sr"> ${text.stars}</span></span>
      </a>
      <a class="language" href="${page ? legalPaths[other][page] : homes[other]}" hreflang="${other}" lang="${other}" aria-label="${text.other}" data-other-language="${other}">${other.toUpperCase()}</a>
      <button class="theme" type="button" aria-label="${text.theme}" title="${text.theme}">
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2" /><path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor" /></svg>
      </button>
    </header>`;
}

function footer(language: Language, page: LegalPageName | undefined) {
  const text = words[language];
  const paths = legalPaths[language];
  const { titles } = legalTexts[language];
  const outside = (href: string, name: string) => `<a href="${href}" target="_blank" rel="noopener">${name}</a>`;
  const column = (title: string, links: string[]) => `<nav aria-label="${title}">
          <h2>${title}</h2>
          <ul>
            ${links.map((link) => `<li>${link}</li>`).join("\n            ")}
          </ul>
        </nav>`;
  return `<footer>
      <div class="foot">
        <div class="foot-about">
          <a class="logo" href="${homes[language]}"><img src="/logos/topoflow/topoflow-logo.png" width="34" height="34" alt="" /><span>Topo<b>Flow</b></span></a>
          <p>${text.about}</p>
        </div>
        ${column(text.features, sectionLinks(language, page))}
        ${column(text.project, [
          outside(REPOSITORY, text.code),
          outside(`${REPOSITORY}/issues`, text.issue),
          `<a href="mailto:${CONTACT}">Contact</a>`,
        ])}
        ${column(
          text.legal,
          // The licence is in the last line.
          (["legal", "privacy", "cookies", "terms"] as const).map((name) => `<a href="${paths[name]}">${titles[name]}</a>`),
        )}
      </div>
      <p class="foot-line"><span>© 2026 Arp0one</span><a href="${paths.licence}">Elastic License 2.0</a><span>${text.host}</span><span>${text.none}</span></p>
    </footer>`;
}

/** Web and e-mail addresses of the texts, as links. */
const withLinks = (body: string) =>
  body
    .replaceAll(CONTACT, `<a href="mailto:${CONTACT}">${CONTACT}</a>`)
    .replace(/(?:www\.|github\.com\/)[\w./-]*[\w/]/g, (address) => `<a href="https://${address}" target="_blank" rel="noopener">${address}</a>`);

function legal(language: Language, page: LegalPageName, licence: string) {
  const { titles, navigation, sections } = legalTexts[language];
  const tabs = (Object.keys(titles) as LegalPageName[]).map(
    (name) => `<a href="${legalPaths[language][name]}"${name === page ? ' aria-current="page"' : ""}>${titles[name]}</a>`,
  );
  const content = sections[page].map(
    ([title, body, anchor]) => `<section${anchor ? ` id="${anchor}"` : ""}>
          <h2>${title}</h2>
          <p>${withLinks(body).replaceAll("\n", "<br />")}</p>
        </section>`,
  );
  if (page === "licence") {
    const text = words[language];
    const escaped = licence.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    content.push(
      `<p><a href="/${THIRD_PARTY_FILE}">${text.thirdParty}</a></p>`,
      `<details><summary>${text.licenceText}</summary><pre lang="en">${escaped}</pre></details>`,
    );
  }
  return `<main class="legal">
      <nav aria-label="${navigation}">${tabs.join("")}</nav>
      <article>
        <h1>${titles[page]}</h1>
        ${content.join("\n        ")}
      </article>
    </main>`;
}

/** The whole head of a legal page. */
function head(language: Language, page: LegalPageName) {
  const address = (item: Language) => `https://topoflow.fr${legalPaths[item][page]}`;
  const title = legalTexts[language].titles[page];
  return `<meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} - TopoFlow</title>
    <meta name="description" content="TopoFlow : ${title.toLowerCase()}." />
    <link rel="icon" type="image/png" href="/logos/topoflow/topoflow-logo.png" />
    <link rel="canonical" href="${address(language)}" />
    <link rel="alternate" hreflang="fr" href="${address("fr")}" />
    <link rel="alternate" hreflang="en" href="${address("en")}" />
    <script src="/landing/theme.js"></script>
    <link rel="stylesheet" href="/src/landing/landing.css" />
    <script type="module" src="/src/landing/landing.ts"></script>`;
}

/** The page `path` (such as /en/legal/privacy/index.html) with its shared parts filled in. */
export function fillSitePage(html: string, path: string, licence: string) {
  const folder = path.replace(/index\.html$/, "");
  const language: Language = folder.startsWith("/en/") ? "en" : "fr";
  const page = (Object.keys(legalPaths[language]) as LegalPageName[]).find((name) => legalPaths[language][name] === folder);
  return html
    .replace("<!-- site:header -->", () => header(language, page))
    .replace("<!-- site:head -->", () => (page ? head(language, page) : ""))
    .replace("<!-- site:legal -->", () => (page ? legal(language, page, licence) : ""))
    .replace("<!-- site:footer -->", () => footer(language, page));
}

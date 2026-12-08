/**
 * Legal notice, privacy policy, cookies, terms of use and licence, shown by the app (`LegalPage`) and written into the
 * pages of the site by the build (`src/landing/layout.ts`). A section is a title, its text, and an
 * anchor when something links to it.
 */
export type LegalPageName = "legal" | "privacy" | "cookies" | "terms" | "licence";
type Section = readonly [title: string, body: string, anchor?: string];
type Texts = { titles: Record<LegalPageName, string>; navigation: string; sections: Record<LegalPageName, readonly Section[]> };

export const legalTexts: Record<"fr" | "en", Texts> = {
  fr: {
    titles: {
      legal: "Mentions légales",
      privacy: "Confidentialité",
      cookies: "Cookies",
      terms: "Conditions d’utilisation",
      licence: "Licence",
    },
    navigation: "Informations légales",
    sections: {
      legal: [
        [
          "Éditeur",
          "Le site topoflow.fr est édité par un particulier, à titre non professionnel, sous le pseudonyme Arp0one. Comme le permet la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique (LCEN, article 1-1), il ne publie pas son identité : ses éléments d’identification ont été communiqués à l’hébergeur.\nContact : contact@topoflow.fr",
        ],
        ["Direction de la publication", "La publication est assurée par l’éditeur du site, Arp0one, particulier non professionnel."],
        [
          "Adresse officielle",
          "TopoFlow n’est publié qu’à l’adresse topoflow.fr. Toute autre adresse qui propose TopoFlow n’est pas officielle : n’y ouvrez pas vos projets, ils pourraient y être lus.",
        ],
        [
          "Hébergement",
          "Infomaniak Network SA\nRue Eugène Marziano 25, 1227 Les Acacias (GE), Suisse\nRegistre du commerce de Genève : CH-660.0.059.996-1 · IDE : CHE-103.167.648\nTéléphone : +41 22 820 35 41\nSite : www.infomaniak.com\nInfomaniak est aussi le seul sous-traitant qui stocke des données pour le site : les journaux techniques du serveur et les messages reçus à l’adresse de contact.",
        ],
        [
          "Code source et licence",
          "Le code de TopoFlow est public sous Elastic License 2.0, sur GitHub : github.com/Arp0one/TopoFlow. La page « Licence » dit ce qu’elle permet. Le nom TopoFlow, son logo et l’adresse topoflow.fr ne sont pas couverts par cette licence et restent réservés : une copie modifiée doit porter un autre nom et un autre logo.",
        ],
        [
          "Propriété intellectuelle",
          "Les éléments de TopoFlow sont mis à disposition sous réserve des droits de leurs auteurs et titulaires. Les contenus et projets créés par l’utilisateur restent sous sa responsabilité et ne sont pas transmis par l’application à un serveur métier. Les logos de marques proposés (fabricants, opérateurs, services) appartiennent à leurs titulaires respectifs ; ils servent uniquement à identifier les équipements, sans lien avec ces marques ni approbation de leur part. Tout titulaire qui ne souhaite pas que son logo figure dans TopoFlow peut le signaler à contact@topoflow.fr : il sera retiré.",
        ],
        [
          "Droit de réponse",
          "Toute personne nommée ou désignée sur le site dispose d’un droit de réponse (LCEN, article 1-1). L’éditeur ayant conservé son anonymat, la demande est à adresser à l’hébergeur, qui la lui transmet, dans les trois mois suivant la publication en cause.",
        ],
        ["Mise à jour", "Dernière mise à jour de ces mentions : 7 décembre 2026."],
      ],
      privacy: [
        [
          "Responsable et périmètre",
          "Le responsable du traitement est l’éditeur du site, Arp0one, joignable à contact@topoflow.fr. Aucun compte, aucun cookie, aucun pistage, aucune donnée de projet envoyée à un serveur : l’éditeur ne reçoit et ne conserve aucune donnée de vos projets, qui restent dans votre navigateur. Les seules données personnelles traitées sont les journaux techniques du serveur qui diffuse le site, décrits plus bas, et les messages que vous choisissez d’envoyer à l’adresse de contact. Le code source étant public, ce fonctionnement peut être vérifié par chacun.",
        ],
        [
          "Données conservées sur votre appareil",
          "Les projets sont enregistrés automatiquement dans IndexedDB, dans le navigateur utilisé. Ils peuvent inclure des noms, notes, adresses IP ou MAC, numéros de série, URLs d’administration, inventaires, plans de locaux et informations de positionnement. Les logos et fichiers importés (notamment fonds de plans) sont associés au projet dans ce stockage local. Pour l’historique des versions, jusqu’à 20 copies antérieures de chaque projet, gardées au plus toutes les 30 minutes, sont conservées dans ce même stockage. Les préférences de langue, de thème, de mode Lecture/Édition et de panneaux repliés, ainsi que la date du dernier export JSON de chaque projet et le nombre de modifications faites depuis (utilisés pour le rappel de sauvegarde), sont enregistrées localement ; l’espace de travail ouvert, le plan et la baie affichés sont seulement mémorisés pour l’onglet du navigateur. TopoFlow demande au navigateur de conserver ce stockage de façon persistante pour limiter le risque d’effacement automatique. TopoFlow n’efface jamais un projet de lui-même, mais le navigateur peut le faire : quand l’espace disque manque, à la fermeture d’une fenêtre de navigation privée ou, dans Safari, après sept jours d’utilisation du navigateur sans interaction avec TopoFlow (si la protection contre le suivi intersite est active). Gardez donc une copie de vos projets dans un fichier. Pour fonctionner hors connexion, notamment une fois installée comme application, TopoFlow fait aussi garder par le navigateur une copie de ses propres fichiers (pages, scripts, polices, images) ; cette copie ne contient aucune donnée de vos projets. Si vous choisissez d’enregistrer un projet dans un fichier, il y est écrit directement sur votre ordinateur, à l’emplacement que vous avez choisi ; le navigateur garde seulement le lien vers ce fichier.",
        ],
        [
          "Données envoyées et exports",
          "TopoFlow n’envoie le contenu de vos projets à aucun serveur. Les exports (JSON, images, PDF, Excel) sont générés dans le navigateur et téléchargés sur l’appareil. Les ressources du site et de l’application, polices et logos par défaut compris, sont chargées uniquement depuis topoflow.fr ; aucun service tiers n’est appelé. Une URL d’administration saisie sur un équipement n’est ouverte que si vous cliquez sur son lien. De même, les liens vers GitHub (github.com), sur le site comme dans l’application, ne l’ouvrent que si vous cliquez dessus ; ce site tiers traite alors votre visite selon sa propre politique de confidentialité. L’hébergeur peut traiter des données techniques de connexion (par exemple adresse IP, date et heure, ressource demandée, navigateur ou référent) dans le cadre de la diffusion et de la sécurité du site. Ces journaux sont tenus par Infomaniak, sous-traitant de l’éditeur, en Suisse (pays reconnu par la Commission européenne comme offrant un niveau de protection adéquat), et conservés pour la durée qu’il fixe, selon sa politique de confidentialité (www.infomaniak.com/fr/cgv/politique-de-confidentialite) ; l’éditeur ne les consulte pas et n’en garde aucune copie.",
        ],
        [
          "Finalités, base légale et droits",
          "Les journaux techniques de l’hébergeur sont nécessaires à la diffusion et à la sécurité du site (intérêt légitime de l’éditeur). Si vous écrivez à l’adresse de contact, votre adresse et votre message servent uniquement à vous répondre (intérêt légitime également) et sont supprimés une fois la demande close. Ces données ne servent ni à du profilage ni à une décision automatisée. Sur les données vous concernant, vous disposez des droits d’accès, de rectification, d’effacement, de limitation et d’opposition prévus par le RGPD. Pour les exercer, écrivez à contact@topoflow.fr. Vous pouvez également introduire une réclamation auprès de la CNIL (www.cnil.fr) ou, en Suisse, du Préposé fédéral à la protection des données et à la transparence (www.edoeb.admin.ch).",
        ],
        [
          "Sensibilité et sécurité des projets",
          "Un projet peut révéler des informations potentiellement sensibles sur une infrastructure informatique ou des locaux. Le stockage du navigateur est local au profil utilisé, mais TopoFlow ne le présente pas comme un coffre-fort et ne chiffre pas les projets au repos. Protégez l’accès à votre appareil et évitez d’y saisir des secrets ou informations que vous ne souhaitez pas conserver dans ce navigateur. Toute personne ayant accès à ce profil ou à l’application exécutée sur la même origine peut potentiellement accéder aux données stockées.",
        ],
        [
          "Vos choix et suppression",
          "Vous pouvez supprimer vos projets un par un dans « Mes projets », ou tout effacer d’un coup avec « Supprimer toutes les données » (projets, logos importés, historique des versions et préférences), ou encore effacer les données du site dans les paramètres du navigateur. Un export JSON peut servir de copie de sauvegarde, mais il devient alors un fichier local dont vous devez protéger et gérer la conservation. L’éditeur ne détenant aucune copie de vos projets, rien n’est à supprimer de son côté.",
        ],
        [
          "Mises à jour",
          "Cette politique décrit le fonctionnement actuel de TopoFlow et sera actualisée si l’hébergement, les traitements techniques ou les fonctionnalités évoluent. Dernière mise à jour : 8 décembre 2026.",
        ],
      ],
      cookies: [
        [
          "Aucun cookie",
          "Ni le site ni l’application ne déposent de cookie. Aucune mesure d’audience, publicité ou outil de suivi n’est intégré, et aucun service tiers n’est appelé. C’est pourquoi aucun bandeau de consentement n’est affiché.",
        ],
        [
          "Ce que le navigateur garde",
          "Pour fonctionner, TopoFlow utilise le stockage de votre navigateur : IndexedDB pour vos projets, vos logos et l’historique des versions, le stockage local pour vos préférences (langue, thème, panneaux repliés, rappel de sauvegarde), et un cache pour les fichiers de l’application, afin qu’elle s’ouvre hors connexion. Ce stockage est strictement nécessaire au service que vous demandez : il est dispensé de consentement. Son contenu n’est pas envoyé.",
        ],
        [
          "Vider le navigateur efface vos projets",
          "Effacer les données du site dans votre navigateur supprime vos projets, sans récupération possible. Enregistrez-les aussi dans un fichier, avec « Exporter ». Pour tout effacer volontairement, utilisez « Supprimer toutes les données » dans « Mes projets ».",
        ],
      ],
      terms: [
        [
          "Objet et accès",
          "TopoFlow est un outil gratuit de conception et de documentation d’infrastructures réseau. Il permet de représenter des topologies logiques et physiques, des baies, des plans de locaux et un plan d’adressage. L’application est fournie telle qu’elle est disponible, sans compte ni service de synchronisation dans sa version actuelle.",
        ],
        [
          "Utilisation responsable",
          "Vous êtes responsable des informations que vous saisissez ou importez, de vos droits à les utiliser et de leur sensibilité. N’intégrez pas de mots de passe, secrets d’accès ou données que vous n’êtes pas autorisé à traiter. Vous restez responsable de la protection de l’appareil et du navigateur où les projets sont enregistrés.",
        ],
        [
          "Conservation et sauvegardes",
          "Les projets sont enregistrés localement dans le navigateur. TopoFlow ne les efface pas de lui-même, mais le navigateur peut le faire (voir la page « Confidentialité »). Vous êtes responsable de leur sauvegarde et de leur exportation. La suppression des données du navigateur, une panne ou un changement d’appareil peut rendre un projet inaccessible ; conservez des exports lorsque cela est nécessaire.",
        ],
        [
          "Limites de l’outil",
          "TopoFlow sert à documenter et concevoir. Ce n’est ni un outil de supervision, ni un outil de découverte du réseau, ni un outil collaboratif. Ses représentations et calculs ne remplacent pas la vérification technique, la validation de sécurité, ni la configuration réelle des équipements. Vérifiez les informations avant de les utiliser pour une décision ou une intervention. Aucun état opérationnel des équipements n’est garanti par le schéma.",
        ],
        [
          "Vos projets vous appartiennent",
          "Vous conservez tous les droits sur vos projets et sur les documents que vous exportez. L’éditeur n’y a pas accès.",
        ],
        [
          "Disponibilité et évolution",
          "L’application peut évoluer à tout moment, sans préavis. Sa disponibilité n’est pas garantie et dépend notamment de l’hébergeur.",
        ],
        [
          "Contact",
          "TopoFlow est développé par une seule personne, sur son temps libre. Vous pouvez écrire à contact@topoflow.fr, sans garantie d’assistance ni de délai de réponse. N’y joignez pas de données sensibles de votre réseau.",
        ],
      ],
      licence: [
        [
          "Elastic License 2.0",
          "Le code de TopoFlow est public sous Elastic License 2.0 (www.elastic.co/licensing/elastic-license). Ce n’est pas une licence « open source » au sens de l’OSI. Vous pouvez utiliser, copier, modifier et redistribuer le logiciel, et l’héberger pour vous-même ou en interne.",
        ],
        [
          "Les trois limites",
          "Ne pas proposer TopoFlow à des tiers comme service hébergé ou géré, qui leur donnerait accès à une part importante de ses fonctions.\nNe pas contourner une protection par clé de licence (TopoFlow n’en a pas aujourd’hui).\nNe pas retirer ni masquer les mentions de licence et de droit d’auteur.",
        ],
        [
          "Si vous redistribuez une copie",
          "Joignez le texte de la licence, et indiquez clairement vos modifications. Donnez à une copie modifiée un autre nom et un autre logo : TopoFlow, son logo et topoflow.fr restent réservés.",
        ],
        [
          "Composants tiers",
          "TopoFlow est construit avec des composants libres, dont React, React Flow, Zod, jsPDF, PDF.js et la police Inter. Chacun garde sa propre licence.",
        ],
      ],
    },
  },
  en: {
    titles: {
      legal: "Legal notice",
      privacy: "Privacy",
      cookies: "Cookies",
      terms: "Terms of use",
      licence: "Licence",
    },
    navigation: "Legal information",
    sections: {
      legal: [
        [
          "Publisher",
          "The topoflow.fr website is published by a private individual, on a non-professional basis, under the pseudonym Arp0one. As permitted by French law no. 2004-575 of 21 June 2004 on confidence in the digital economy (LCEN, article 1-1), they do not publish their identity: their identification details have been provided to the host.\nContact: contact@topoflow.fr",
        ],
        ["Publication director", "Publication is handled by the site's publisher, Arp0one, a non-professional private individual."],
        [
          "Official address",
          "TopoFlow is only published at topoflow.fr. Any other address offering TopoFlow is not official: do not open your projects there, they could be read.",
        ],
        [
          "Hosting",
          "Infomaniak Network SA\nRue Eugène Marziano 25, 1227 Les Acacias (GE), Switzerland\nGeneva commercial register: CH-660.0.059.996-1 · UID: CHE-103.167.648\nPhone: +41 22 820 35 41\nWebsite: www.infomaniak.com\nInfomaniak is also the only processor storing data for the site: the technical logs of the server and the messages received at the contact address.",
        ],
        [
          "Source code and licence",
          "The TopoFlow code is public under the Elastic License 2.0, on GitHub: github.com/Arp0one/TopoFlow. The “Licence” page says what it allows. The TopoFlow name, its logo and the topoflow.fr address are not covered by this licence and remain reserved: a modified copy must use another name and another logo.",
        ],
        [
          "Intellectual property",
          "TopoFlow materials are made available subject to the rights of their authors and owners. Users remain responsible for content and projects they create; the application does not send them to a business server. The brand logos offered (manufacturers, carriers, services) belong to their respective owners; they only serve to identify devices, with no link to or endorsement by these brands. Any owner who does not want their logo in TopoFlow can say so at contact@topoflow.fr: it will be removed.",
        ],
        [
          "Right of reply",
          "Anyone named or referred to on the site has a right of reply (LCEN, article 1-1). As the publisher has kept their anonymity, the request is to be sent to the host, who passes it on, within three months of the publication concerned.",
        ],
        ["Updates", "This notice was last updated on 7 December 2026."],
      ],
      privacy: [
        [
          "Controller and scope",
          "The data controller is the publisher of the site, Arp0one, who can be reached at contact@topoflow.fr. No account, no cookies, no tracking, no project data sent to a server: the publisher neither receives nor keeps any of your project data, which stays in your browser. The only personal data processed are the technical logs of the server delivering the site, described below, and the messages you choose to send to the contact address. As the source code is public, anyone can check how it works.",
        ],
        [
          "Data stored on your device",
          "Projects are saved automatically in IndexedDB in the browser you use. They may contain names, notes, IP or MAC addresses, serial numbers, administration URLs, inventories, floor plans and placement information. Imported logos and files (including floor-plan backgrounds) are stored with the project locally. For the version history, up to 20 earlier copies of each project, kept at most every 30 minutes, are stored in the same place. Language, theme, Read/Edit and folded-panel preferences, as well as the date of each project's last JSON export and the number of changes made since (used for the backup reminder), are stored locally; the open workspace and the floor plan and rack shown are only remembered for the browser tab. TopoFlow asks the browser to keep this storage persistent to reduce the risk of automatic deletion. TopoFlow never deletes a project by itself, but the browser may: when disk space runs low, when a private browsing window is closed or, in Safari, after seven days of browser use without interacting with TopoFlow (if cross-site tracking prevention is on). So keep a copy of your projects in a file. To work offline, including once installed as an app, TopoFlow also has the browser keep a copy of its own files (pages, scripts, fonts, images); this copy contains none of your project data. If you choose to save a project in a file, it is written directly on your computer, where you chose; the browser only keeps the link to that file.",
        ],
        [
          "Data sent and exports",
          "TopoFlow does not send your project contents to any server. Exports (JSON, images, PDF, Excel) are generated in the browser and downloaded to your device. The resources of the site and the application, including fonts and default logos, are loaded only from topoflow.fr; no third-party service is called. An administration URL entered on a device is only opened if you click its link. Likewise, links to GitHub (github.com), on the site and in the application, only open it if you click them; that third-party site then handles your visit under its own privacy policy. The host may process technical connection data (for example IP address, date and time, requested resource, browser or referrer) to deliver and secure the site. These logs are kept by Infomaniak, the publisher's processor, in Switzerland (recognised by the European Commission as providing an adequate level of protection) for the period it sets, according to its privacy policy (www.infomaniak.com/en/legal/confidentiality-policy); the publisher does not consult them and keeps no copy.",
        ],
        [
          "Purposes, legal basis and rights",
          "The host's technical logs are needed to deliver and secure the site (the publisher's legitimate interest). If you write to the contact address, your address and message are used only to reply to you (legitimate interest too) and are deleted once the request is closed. These data are used neither for profiling nor for automated decisions. Over data about you, you have the rights of access, rectification, erasure, restriction and objection provided by the GDPR. To exercise them, write to contact@topoflow.fr. You may also lodge a complaint with the French CNIL (www.cnil.fr) or, in Switzerland, with the Federal Data Protection and Information Commissioner (www.edoeb.admin.ch).",
        ],
        [
          "Project sensitivity and security",
          "A project may reveal potentially sensitive information about an IT infrastructure or premises. Browser storage is local to the profile in use, but TopoFlow does not present it as a vault and does not encrypt projects at rest. Protect access to your device and avoid entering secrets or information you do not want stored in this browser. Anyone with access to this profile or code running on the same origin may potentially access stored data.",
        ],
        [
          "Your choices and deletion",
          "You can delete projects one by one in “My projects”, erase everything at once with “Delete all data” (projects, imported logos, version history and preferences), or clear this site's data in your browser settings. A JSON export can serve as a backup, but it becomes a local file that you must protect and manage. The publisher holds no copy of your projects, so there is nothing to delete on its side.",
        ],
        [
          "Updates",
          "This policy describes how TopoFlow currently works and will be updated if hosting, technical processing or features change. Last updated: 8 December 2026.",
        ],
      ],
      cookies: [
        [
          "No cookies",
          "Neither the site nor the application sets any cookie. No audience measurement, advertising or tracking tool is included, and no third-party service is called. This is why no consent banner is shown.",
        ],
        [
          "What the browser keeps",
          "To work, TopoFlow uses your browser's storage: IndexedDB for your projects, logos and version history, local storage for your preferences (language, theme, folded panels, backup reminder), and a cache for the application files, so that it opens offline. This storage is strictly necessary for the service you ask for: it is exempt from consent. Its content is not sent anywhere.",
        ],
        [
          "Clearing the browser erases your projects",
          "Clearing this site's data in your browser deletes your projects, with no way to recover them. Save them to a file too, with “Export”. To erase everything on purpose, use “Delete all data” in “My projects”.",
        ],
      ],
      terms: [
        [
          "Purpose and access",
          "TopoFlow is a free tool for designing and documenting network infrastructure. It can represent logical and physical topologies, racks, floor plans and an addressing plan. The application is provided as available, with no account or synchronisation service in its current version.",
        ],
        [
          "Responsible use",
          "You are responsible for information you enter or import, your rights to use it and its sensitivity. Do not include passwords, access secrets or data you are not authorised to process. You remain responsible for protecting the device and browser where projects are stored.",
        ],
        [
          "Storage and backups",
          "Projects are stored locally in the browser. TopoFlow does not delete them by itself, but the browser may (see the “Privacy” page). You are responsible for backing them up and exporting copies. Clearing browser data, a failure or changing devices may make a project inaccessible; keep exports when needed.",
        ],
        [
          "Tool limitations",
          "TopoFlow is for documentation and design. It is not a monitoring, network discovery or collaboration tool. Its diagrams and calculations do not replace technical checks, security review or actual equipment configuration. Verify information before relying on it for a decision or intervention. A diagram does not guarantee the operational state of equipment.",
        ],
        ["Your projects are yours", "You keep every right over your projects and the documents you export. The publisher has no access to them."],
        [
          "Availability and changes",
          "The application may change at any time without notice. Its availability is not guaranteed and depends in part on the host.",
        ],
        [
          "Contact",
          "TopoFlow is developed by one person in their spare time. You can write to contact@topoflow.fr, with no guarantee of support or of a reply time. Do not attach sensitive data from your network.",
        ],
      ],
      licence: [
        [
          "Elastic License 2.0",
          "The TopoFlow code is public under the Elastic License 2.0 (www.elastic.co/licensing/elastic-license). It is not an open source licence as defined by the OSI. You may use, copy, modify and redistribute the software, and host it for yourself or internally.",
        ],
        [
          "The three limits",
          "Do not offer TopoFlow to third parties as a hosted or managed service giving them access to a substantial part of its features.\nDo not circumvent a licence key protection (TopoFlow has none today).\nDo not remove or hide licence and copyright notices.",
        ],
        [
          "If you redistribute a copy",
          "Include the text of the licence, and say clearly what you changed. Give a modified copy another name and another logo: TopoFlow, its logo and topoflow.fr remain reserved.",
        ],
        [
          "Third-party components",
          "TopoFlow is built with free components, including React, React Flow, Zod, jsPDF, PDF.js and the Inter typeface. Each keeps its own licence.",
        ],
      ],
    },
  },
};

import { useState } from "react";
import { Modal } from "./Modal";
import { useLanguage } from "../../i18n";
import { legalTexts, type LegalPageName } from "../lib/legalTexts";

export function LegalPage({ onClose }: { onClose: () => void }) {
  const language = useLanguage();
  const locale = legalTexts[language];
  const [page, setPage] = useState<LegalPageName>("legal");
  const pageNames = Object.keys(locale.titles) as LegalPageName[];
  return (
    <Modal title={locale.titles[page]} onClose={onClose} wide>
      <div className="legal-page">
        <nav className="legal-tabs" aria-label={locale.navigation}>
          {pageNames.map((id) => (
            <button key={id} type="button" aria-current={page === id ? "page" : undefined} onClick={() => setPage(id)}>
              {locale.titles[id]}
            </button>
          ))}
        </nav>
        <article className="legal-content" aria-labelledby="legal-page-heading">
          <h1 id="legal-page-heading">{locale.titles[page]}</h1>
          {locale.sections[page].map(([heading, body]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              {body.split("\n").map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </section>
          ))}
        </article>
      </div>
    </Modal>
  );
}

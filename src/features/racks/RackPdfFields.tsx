import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { t, useLanguage } from "../../i18n";
import { MIN_READABLE_PORT_MM, fitPortSize, measureRack, rackPageSlices, type RackPdfOptions } from "../workspace/rackPdfLayout";

const choices = {
  paper: [
    ["a4", "A4"],
    ["a3", "A3"],
  ],
  orientation: [
    ["portrait", "Portrait"],
    ["landscape", "Paysage"],
  ],
  layout: [
    ["fit", "Une page"],
    ["pages", "Plusieurs pages"],
  ],
} as const;

const titles = { paper: "Format", orientation: "Orientation", layout: "Mise en page" } as const;

/**
 * Page setup of rack PDFs, in the export dialog. The racks drawn behind the dialog are measured
 * to warn when fitting one page makes ports unreadable, and to tell how many pages a split takes.
 */
export function RackPdfFields({ value, rackIds, onChange }: { value: RackPdfOptions; rackIds: string[]; onChange: (value: RackPdfOptions) => void }) {
  const language = useLanguage();
  const [estimate, setEstimate] = useState({ port: 0, pages: 0 });
  const key = rackIds.join(",");
  useEffect(() => {
    const ids = new Set(key.split(",").map((id) => `rack:${id}`));
    const measures = [...document.querySelectorAll<HTMLElement>("[data-export-id]")]
      .filter((element) => ids.has(element.dataset.exportId ?? ""))
      .map(measureRack);
    const ports = measures.filter((measure) => measure.minPort > 0).map((measure) => fitPortSize(measure, value));
    setEstimate({
      port: ports.length ? Math.min(...ports) : 0,
      pages: measures.reduce((sum, measure) => sum + rackPageSlices(measure, value).length, 0),
    });
  }, [key, value]);
  const tooSmall = value.layout === "fit" && estimate.port > 0 && estimate.port < MIN_READABLE_PORT_MM;
  return (
    <fieldset className="rack-pdf-fields">
      <legend>{t("PDF des baies")}</legend>
      {(Object.keys(choices) as (keyof typeof choices)[]).map((field) => (
        <div className="rack-pdf-row" role="radiogroup" aria-label={t(titles[field])} key={field}>
          <span aria-hidden="true">{t(titles[field])}</span>
          <div className="segmented">
            {choices[field].map(([option, label]) => (
              <label key={option} className={value[field] === option ? "is-active" : ""}>
                <input
                  type="radio"
                  name={`rack-pdf-${field}`}
                  value={option}
                  checked={value[field] === option}
                  onChange={() => onChange({ ...value, [field]: option })}
                />
                {t(label)}
              </label>
            ))}
          </div>
        </div>
      ))}
      {tooSmall ? (
        <p className="rack-pdf-warning" role="alert">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>
            {t("Ports très petits sur une page")} (≈ {estimate.port.toLocaleString(language, { maximumFractionDigits: 1 })} mm).{" "}
            {t("Choisissez A3 ou « Plusieurs pages ».")}
          </span>
        </p>
      ) : (
        value.layout === "pages" &&
        estimate.pages > 0 && (
          <p className="rack-pdf-hint">
            {estimate.pages} {t(estimate.pages > 1 ? "pages, en-tête et numéros d’U répétés" : "page")}
          </p>
        )
      )}
    </fieldset>
  );
}

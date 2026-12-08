import { Minus, Plus } from "lucide-react";
import { t } from "../../i18n";
import { useEffect, useState } from "react";
import { useReactFlow, useViewport } from "@xyflow/react";

/** Zoom out, the zoom typed in percent, zoom in: a group of the diagram's toolbar. */
export function ZoomControl() {
  const { zoom } = useViewport();
  const flow = useReactFlow();
  const percent = Math.round(zoom * 100);
  const [draft, setDraft] = useState(String(percent));
  useEffect(() => setDraft(String(percent)), [percent]);
  const apply = () => {
    const value = Number(draft);
    if (!draft.trim() || !Number.isFinite(value)) {
      setDraft(String(percent));
      return;
    }
    const clamped = Math.max(15, Math.min(200, value));
    setDraft(String(clamped));
    void flow.zoomTo(clamped / 100);
  };
  return (
    <div className="zoom-control" role="group" aria-label="Zoom">
      <button aria-label={t("Zoom arrière")} title={t("Zoom arrière")} onClick={() => void flow.zoomOut()}>
        <Minus size={17} />
      </button>
      <label>
        <input
          aria-label={t("Zoom (%)")}
          type="number"
          min="15"
          max="200"
          step="5"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={apply}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setDraft(String(percent));
            }
          }}
        />
        <span>%</span>
      </label>
      <button aria-label={t("Zoom avant")} title={t("Zoom avant")} onClick={() => void flow.zoomIn()}>
        <Plus size={17} />
      </button>
    </div>
  );
}

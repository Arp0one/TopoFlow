import { useEffect, useRef } from "react";
import type { FloorPlan } from "../../domain/model";
import { t } from "../../i18n";
import { createImageObjectUrl } from "../../shared/lib/imageObjectUrl";

/** The imported background of a plan: an image, or a PDF (shown in a frame when it has no preview). */
export function PlanBackground({ plan }: { plan: FloorPlan }) {
  const image = useRef<HTMLImageElement>(null);
  const { backgroundType, backgroundDataUrl, backgroundPreviewDataUrl } = plan;
  useEffect(() => {
    const url = createImageObjectUrl(backgroundType === "pdf" ? backgroundPreviewDataUrl : backgroundDataUrl);
    if (image.current) image.current.src = url ?? "";
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [plan.id, backgroundType, backgroundDataUrl, backgroundPreviewDataUrl]);
  if (backgroundType === "image" ? backgroundDataUrl : backgroundType === "pdf" && backgroundPreviewDataUrl)
    return <img ref={image} className="plan-image-background" alt="" draggable={false} />;
  if (backgroundType === "pdf" && backgroundDataUrl)
    return <iframe className="plan-pdf-background" title={t("Fond PDF du plan")} src={`${backgroundDataUrl}#toolbar=0&navpanes=0&view=Fit`} />;
  return null;
}

import type { FitViewOptions } from "@xyflow/react";

/**
 * Margins kept when the diagram is framed: the bottom one leaves room for the toolbar
 * floating 92 px above the bottom edge (48 px high), so the last row of devices stays visible.
 */
export const FIT_PADDING: FitViewOptions["padding"] = { top: "56px", left: "56px", right: "56px", bottom: "164px" };

/** Framing never zooms in past this: a small diagram is shown at its real size, not enlarged. */
export const FIT_MAX_ZOOM = 1;

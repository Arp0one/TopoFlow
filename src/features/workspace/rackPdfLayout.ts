/** Page setup of rack PDF exports: paper, orientation, and one fitted page or slices of units. */
export type RackPdfOptions = {
  paper: "a4" | "a3";
  orientation: "portrait" | "landscape";
  layout: "fit" | "pages";
};

export const defaultRackPdfOptions: RackPdfOptions = { paper: "a4", orientation: "portrait", layout: "fit" };

/** Page margin, in mm. */
export const PAGE_MARGIN = 10;
/** Below this size (smallest side, in mm) port numbers can no longer be read on paper. */
export const MIN_READABLE_PORT_MM = 3;

const papers = { a4: [210, 297], a3: [297, 420] } as const;

/** Page width and height in mm. */
export function pageSize({ paper, orientation }: RackPdfOptions) {
  const [width, height] = papers[paper];
  return orientation === "portrait" ? [width, height] : [height, width];
}

/** Geometry of a rendered rack, in CSS px from the top of its export element. */
export type RackMeasure = {
  width: number;
  height: number;
  /** Top of the first unit row (the heading and messages sit above). */
  rowsTop: number;
  unitSize: number;
  capacity: number;
  /** Smallest port side, 0 when the rack has no ports. */
  minPort: number;
  /** Installed faces, as row index ranges from the top [top, bottom). */
  devices: { top: number; bottom: number }[];
};

/**
 * Width of an export element with its sideways-scrolling parts unrolled (a rack wider than its
 * column scrolls on screen; the export shows it whole).
 */
export function fullWidth(element: HTMLElement) {
  // Only scroll containers count: an ellipsed label also reports a wider scrollWidth.
  const hidden = [element, ...element.querySelectorAll<HTMLElement>("*")]
    .filter((node) => /auto|scroll/.test(getComputedStyle(node).overflowX))
    .reduce((widest, node) => Math.max(widest, node.scrollWidth - node.clientWidth), 0);
  return element.clientWidth + hidden;
}

export function measureRack(element: HTMLElement): RackMeasure {
  const box = element.getBoundingClientRect();
  const board = element.querySelector<HTMLElement>(".rack-unit-board");
  const rows = element.querySelectorAll<HTMLElement>(".rack-unit-row");
  const rowsTop = board ? board.getBoundingClientRect().top - box.top + board.clientTop : 0;
  const unitSize = rows[0]?.getBoundingClientRect().height || 1;
  const ports = [...element.querySelectorAll<HTMLElement>(".rack-front-port")].map((port) => {
    const rect = port.getBoundingClientRect();
    return Math.min(rect.width, rect.height);
  });
  return {
    width: fullWidth(element),
    height: element.scrollHeight,
    rowsTop,
    unitSize,
    capacity: rows.length,
    minPort: ports.length ? Math.min(...ports) : 0,
    devices: [...element.querySelectorAll<HTMLElement>(".rack-installed-device")].map((face) => {
      const rect = face.getBoundingClientRect();
      const top = Math.round((rect.top - box.top - rowsTop) / unitSize);
      return { top, bottom: top + Math.max(1, Math.round(rect.height / unitSize)) };
    }),
  };
}

/** Smallest port side in mm when the whole rack (plus `extraHeight` px of title block) fits one page. */
export function fitPortSize(measure: RackMeasure, options: RackPdfOptions, extraHeight = 0) {
  const [width, height] = pageSize(options);
  const mmPerPx = Math.min((width - PAGE_MARGIN * 2) / measure.width, (height - PAGE_MARGIN * 2) / (measure.height + extraHeight));
  return measure.minPort * mmPerPx;
}

/**
 * Rows of each page when the rack is printed across the page width: the heading, the legend and
 * the title block (`extraHeight` px) are repeated on every page. A cut never goes through an
 * installed device when the page can hold it.
 */
export function rackPageSlices(measure: RackMeasure, options: RackPdfOptions, extraHeight = 0) {
  const [width, height] = pageSize(options);
  const mmPerPx = (width - PAGE_MARGIN * 2) / measure.width;
  const repeated = measure.height - measure.capacity * measure.unitSize + extraHeight;
  const perPage = Math.max(1, Math.floor(((height - PAGE_MARGIN * 2) / mmPerPx - repeated) / measure.unitSize));
  const slices: { start: number; end: number }[] = [];
  for (let start = 0; start < measure.capacity;) {
    let end = Math.min(measure.capacity, start + perPage);
    const cut = measure.devices.find((device) => device.top < end && device.bottom > end);
    if (end < measure.capacity && cut && cut.top > start) end = cut.top;
    slices.push({ start, end });
    start = end;
  }
  return slices;
}

import { GRID_SIZE } from "./layout";
import type { Device, Point, Project } from "./model";
import { dimensions, rackPlacement } from "./racks";

const PADDING = GRID_SIZE * 2;
const TITLE = GRID_SIZE * 3;
const CARD_GAP = GRID_SIZE * 3;
const RACK_GAP = GRID_SIZE * 2;
const BLOCK_GAP = GRID_SIZE * 4;
const LOOSE_COLUMNS = 3;
/** Rooms without a rack share rows beside the others, no wider than this. */
const SMALL_ROOMS_WIDTH = GRID_SIZE * 40;
const COLORS = { site: "#64748b", room: "#0d9488", rack: "#2563eb" };

/** A frame around the devices of a place, drawn like a zone of the logical view. */
type PlaceFrame = { id: string; name: string; color: string; width: number; height: number; siteId: string };
type Drawing = { positions: Record<string, Point>; frames: PlaceFrame[] };
/** Something of a known size that can be put at a given place. */
type Block = { width: number; height: number; draw: (x: number, y: number, drawing: Drawing) => void };

const onGrid = (value: number) => Math.ceil(value / GRID_SIZE) * GRID_SIZE;

const card = (device: Device): Block => {
  const size = dimensions(device);
  return {
    width: onGrid(size.width),
    height: onGrid(size.height),
    draw: (x, y, drawing) => {
      drawing.positions[device.id] = { x, y };
    },
  };
};

/** Rows of blocks, a new one each time `fits` refuses the next block. */
function flow(blocks: Block[], gap: number, fits: (block: Block, row: Block[], width: number) => boolean): Block {
  const rows: Block[][] = [];
  for (const block of blocks) {
    const row = rows[rows.length - 1];
    const width = row ? row.reduce((sum, item) => sum + item.width + gap, 0) : 0;
    if (row && fits(block, row, width)) row.push(block);
    else rows.push([block]);
  }
  const widthOf = (row: Block[]) => row.reduce((sum, item) => sum + item.width, 0) + gap * (row.length - 1);
  const heightOf = (row: Block[]) => Math.max(...row.map((item) => item.height));
  return {
    width: Math.max(0, ...rows.map(widthOf)),
    height: rows.reduce((sum, row) => sum + heightOf(row), 0) + gap * Math.max(0, rows.length - 1),
    draw: (x, y, drawing) => {
      let top = y;
      for (const row of rows) {
        let left = x;
        for (const item of row) {
          item.draw(left, top, drawing);
          left += item.width + gap;
        }
        top += heightOf(row) + gap;
      }
    },
  };
}

const inRow = (blocks: Block[], gap: number, maxWidth = Infinity) => flow(blocks, gap, (block, _row, width) => width + block.width <= maxWidth);
const inColumn = (blocks: Block[], gap: number) => flow(blocks, gap, () => false);
const inGrid = (blocks: Block[]) => flow(blocks, CARD_GAP, (_block, row) => row.length < LOOSE_COLUMNS);

/** A block in the middle of a wider space. */
const centred = (inner: Block, width: number): Block => ({
  width: Math.max(width, inner.width),
  height: inner.height,
  draw: (x, y, drawing) => inner.draw(x + onGrid(Math.max(0, width - inner.width) / 2), y, drawing),
});

const framed = (id: string, name: string, color: string, siteId: string, inner: Block): Block => {
  const width = inner.width + PADDING * 2;
  const height = inner.height + TITLE + PADDING;
  return {
    width,
    height,
    draw: (x, y, drawing) => {
      drawing.positions[id] = { x, y };
      // Outer frames first, so they are drawn behind what they hold.
      drawing.frames.push({ id, name, color, width, height, siteId });
      inner.draw(x + PADDING, y + TITLE, drawing);
    },
  };
};

/** The rack a device is mounted in, if any. */
const rackOf = (p: Project, device: Device) => p.devices.find((item) => item.id === rackPlacement(p, device.id)?.rackId);

/** Where a device stands: the room of its rack, its own location, or the plan it is placed on. */
export function roomOf(p: Project, device: Device) {
  const rack = rackOf(p, device);
  if (rack) return rack.location.trim();
  return device.location.trim() || p.plans.find((plan) => plan.placements[device.id])?.name || "";
}

/** The site a device stands on: that of its rack when it is mounted in one. */
export const siteOf = (p: Project, device: Device) => rackOf(p, device)?.siteId ?? device.siteId;

/** Whether a device belongs to a site, the site itself included: what a view of that site frames. */
export const onSite = (p: Project, device: Device, siteId: string) => device.id === siteId || siteOf(p, device) === siteId;

/**
 * Places the devices of the physical view where they really are: one frame per site, room and
 * rack, a rack's equipment from the top unit down. Devices with no known place stay unframed.
 */
export function physicalLayout(p: Project, shown: Device[]): Drawing {
  const siteIdOf = (device: Device) => siteOf(p, device) ?? "";
  // Internet stands above the sites, which reach it through their carriers.
  const clouds = shown.filter((device) => device.type === "cloud");
  const devices = shown.filter((device) => device.type !== "cloud");
  const siteIds = [...new Set(devices.map(siteIdOf))].sort((a, b) => Number(!a) - Number(!b));
  const sites = siteIds.map((siteId) => {
    const here = devices.filter((device) => siteIdOf(device) === siteId);
    const rooms = [...new Set(here.map((device) => roomOf(p, device)))].sort((a, b) => Number(!a) - Number(!b));
    const blocks = rooms.map((room) => {
      const inRoom = here.filter((device) => roomOf(p, device) === room);
      const racks = p.devices.filter((rack) => rack.type === "rack" && inRoom.some((device) => rackOf(p, device) === rack));
      const frames = racks.map((rack) => {
        const mounted = inRoom
          .filter((device) => rackOf(p, device) === rack)
          .sort((a, b) => rackPlacement(p, b.id)!.start - rackPlacement(p, a.id)!.start);
        return framed(`place-rack-${rack.id}`, rack.name, COLORS.rack, siteId, inColumn(mounted.map(card), RACK_GAP));
      });
      const loose = inRoom.filter((device) => !rackOf(p, device));
      const content = inRow([...frames, ...(loose.length ? [inGrid(loose.map(card))] : [])], BLOCK_GAP);
      return { hasRack: racks.length > 0, block: room ? framed(`place-room-${siteId}-${room}`, room, COLORS.room, siteId, content) : content };
    });
    const withRacks = blocks.filter((item) => item.hasRack).map((item) => item.block);
    const others = blocks.filter((item) => !item.hasRack).map((item) => item.block);
    const content = inRow([...withRacks, ...(others.length ? [inRow(others, BLOCK_GAP, SMALL_ROOMS_WIDTH)] : [])], BLOCK_GAP);
    const site = p.devices.find((device) => device.id === siteId);
    // A site's description is its postal address.
    const name = site && [site.name, site.description.trim()].filter(Boolean).join(" · ");
    return site ? framed(`place-site-${site.id}`, name!, COLORS.site, siteId, content) : content;
  });
  const drawing: Drawing = { positions: {}, frames: [] };
  const below = inRow(sites, BLOCK_GAP * 2);
  const above = inRow(clouds.map(card), BLOCK_GAP);
  inColumn([centred(above, below.width), below], BLOCK_GAP * 2).draw(0, 0, drawing);
  return drawing;
}

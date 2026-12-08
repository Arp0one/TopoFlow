/** Shared geometry for compact VM cards, their grid and the host's bounds. */
export const VM_PAGE_SIZE = 8;
// 2 × 160 + gap + insets = 384, an even number of grid squares: the host fills it exactly.
export const VM_WIDTH = 160;
export const VM_HEIGHT = 42;
export const VM_GAP = 40;
export const VM_INSET = 12;
export const VM_HEADER = 88;
export const VM_FOOTER = 22;
export const VM_COLUMNS = 2;
export const VM_HOST_WIDTH = VM_COLUMNS * VM_WIDTH + VM_GAP + VM_INSET * 2;

/**
 * Photo sizes the shop asks for. Every photo is resized once per width, so: few widths.
 * Used by next.config.ts and by /api/image, which refuses any other width or quality.
 */
export const DEVICE_SIZES = [640, 828, 1080, 1920];
export const IMAGE_SIZES = [64, 128, 256, 384];
/** 75 for everything by default; 90 for product photos (ProductImage), where smooth ceramic shows compression at 75. */
export const QUALITIES = [75, 90];

/**
 * The square part of a meal photo kept as its thumbnail. All in the photo's own pixels, so the
 * same crop draws the same thumbnail whatever size the photo is shown at.
 */
export type Crop = { x: number; y: number; size: number }

export type PhotoSize = { width: number; height: number }

/** Where the food is, as the AI sees it: shares (0 to 1) of the photo's width and height. */
export type FoodBox = { x: number; y: number; width: number; height: number }

/** Furthest zoom offered: a third of the photo's short side. */
export const MAX_ZOOM = 3

/** Room kept around the food when the AI picks the crop, as a share of the food's size. */
const BOX_PADDING = 0.15

const shortSide = ({ width, height }: PhotoSize) => Math.min(width, height)
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** Keeps a crop square, inside the photo and no smaller than the furthest zoom. */
export const clampCrop = (crop: Crop, photo: PhotoSize): Crop => {
  const size = clamp(crop.size, shortSide(photo) / MAX_ZOOM, shortSide(photo))
  return {
    size,
    x: clamp(crop.x, 0, photo.width - size),
    y: clamp(crop.y, 0, photo.height - size),
  }
}

/** The biggest square in the middle of the photo: the thumbnail before anyone picks one. */
export const centerCrop = (photo: PhotoSize): Crop => {
  const size = shortSide(photo)
  return { size, x: (photo.width - size) / 2, y: (photo.height - size) / 2 }
}

/** A square around where the AI says the food is, with a little room, kept inside the photo. */
export const cropAroundBox = (box: FoodBox, photo: PhotoSize): Crop => {
  const width = box.width * photo.width
  const height = box.height * photo.height
  // Sized first, so a box bigger than the photo still centres on the food.
  const size = clamp(
    Math.max(width, height) * (1 + 2 * BOX_PADDING),
    shortSide(photo) / MAX_ZOOM,
    shortSide(photo),
  )
  const centreX = (box.x + box.width / 2) * photo.width
  const centreY = (box.y + box.height / 2) * photo.height
  return clampCrop({ size, x: centreX - size / 2, y: centreY - size / 2 }, photo)
}

/** How far in the crop is zoomed: 1 is the whole short side, up to MAX_ZOOM. */
export const zoomOf = (crop: Crop, photo: PhotoSize) => shortSide(photo) / crop.size

/** The crop zoomed to `zoom`, keeping its centre where it was. */
export const zoomCrop = (crop: Crop, zoom: number, photo: PhotoSize): Crop => {
  const size = shortSide(photo) / clamp(zoom, 1, MAX_ZOOM)
  const centreX = crop.x + crop.size / 2
  const centreY = crop.y + crop.size / 2
  return clampCrop({ size, x: centreX - size / 2, y: centreY - size / 2 }, photo)
}

/** The crop moved by some of the photo's pixels, staying inside it. */
export const moveCrop = (crop: Crop, dx: number, dy: number, photo: PhotoSize): Crop =>
  clampCrop({ ...crop, x: crop.x + dx, y: crop.y + dy }, photo)

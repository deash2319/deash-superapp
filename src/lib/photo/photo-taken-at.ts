/**
 * When a photo was taken, read from its EXIF data, so a photo picked from the phone's photos can
 * be dated to the day it was taken (a Macros meal, an Aligner check-in). Phones turn HEIC into JPEG when a web page picks a photo,
 * and keep the date. Only the first part of the file is read, as EXIF sits at the start.
 */

/** EXIF is at the start of a JPEG; this is plenty and keeps big photos from being read whole. */
const HEAD_BYTES = 256 * 1024

const DATE_TIME_ORIGINAL = 0x9003
const DATE_TIME = 0x0132
const EXIF_POINTER = 0x8769

type Reader = { view: DataView; little: boolean; start: number }

const u16 = ({ view, little }: Reader, at: number) => view.getUint16(at, little)
const u32 = ({ view, little }: Reader, at: number) => view.getUint32(at, little)

/** The ASCII value of a tag in one IFD, or the offset of a pointer tag; null when absent. */
const findTag = (reader: Reader, ifdOffset: number, tag: number) => {
  const at = reader.start + ifdOffset
  if (at + 2 > reader.view.byteLength) return null
  const count = u16(reader, at)
  for (let index = 0; index < count; index += 1) {
    const entry = at + 2 + index * 12
    if (entry + 12 > reader.view.byteLength) return null
    if (u16(reader, entry) === tag) return entry
  }
  return null
}

const readAscii = (reader: Reader, entry: number) => {
  const length = u32(reader, entry + 4)
  // Values over four bytes live elsewhere, at the offset the entry gives.
  const at = length > 4 ? reader.start + u32(reader, entry + 8) : entry + 8
  if (at + length > reader.view.byteLength) return null
  let text = ''
  for (let index = 0; index < length - 1; index += 1) {
    text += String.fromCharCode(reader.view.getUint8(at + index))
  }
  return text
}

/** "2026:12:14 19:42:05" as a local Date; null when it does not read as one. */
export const parseExifDate = (text: string | null) => {
  const match = text?.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/)
  if (!match) return null
  const [, year, month, day, hour, minute, second] = match.map(Number)
  if (!year || !month || !day) return null
  const date = new Date(year, month - 1, day, hour, minute, second)
  return Number.isNaN(date.getTime()) ? null : date
}

/** The APP1 Exif block's TIFF header, as a reader; null when the bytes are not an EXIF JPEG. */
const exifReader = (view: DataView): Reader | null => {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null
  let at = 2
  while (at + 4 <= view.byteLength) {
    const marker = view.getUint16(at)
    const size = view.getUint16(at + 2)
    const isExif =
      marker === 0xffe1 && at + 10 <= view.byteLength && view.getUint32(at + 4) === 0x45786966
    if (isExif) {
      const start = at + 10
      const order = view.getUint16(start)
      if (order !== 0x4949 && order !== 0x4d4d) return null
      return { view, little: order === 0x4949, start }
    }
    // Image data starts here, and there was no EXIF before it.
    if (marker === 0xffda || (marker & 0xff00) !== 0xff00) return null
    at += 2 + size
  }
  return null
}

/** When the photo in these bytes was taken; null when it does not say. */
export const takenAtFromBytes = (buffer: ArrayBuffer) => {
  const reader = exifReader(new DataView(buffer))
  if (!reader) return null
  const ifd0 = u32(reader, reader.start + 4)
  const pointer = findTag(reader, ifd0, EXIF_POINTER)
  if (pointer !== null) {
    const original = findTag(reader, u32(reader, pointer + 8), DATE_TIME_ORIGINAL)
    const date = original === null ? null : parseExifDate(readAscii(reader, original))
    if (date) return date
  }
  const changed = findTag(reader, ifd0, DATE_TIME)
  return changed === null ? null : parseExifDate(readAscii(reader, changed))
}

/**
 * When a picked photo was taken: its EXIF date, or else the file's own date when that is clearly
 * older than now (a fresh camera shot carries now, which says nothing). Null when unknown.
 */
export const readPhotoTakenAt = async (file: File, now: Date) => {
  try {
    const fromExif = takenAtFromBytes(await file.slice(0, HEAD_BYTES).arrayBuffer())
    if (fromExif) return fromExif
  } catch {
    // An unreadable file has no date; the photo itself is still used.
  }
  const modified = new Date(file.lastModified)
  return now.getTime() - modified.getTime() > 60 * 60 * 1000 ? modified : null
}

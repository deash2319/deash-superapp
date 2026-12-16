import { describe, expect, it } from 'vitest'
import { parseExifDate, readPhotoTakenAt, takenAtFromBytes } from './macros-photo-taken-at'

/** A tiny JPEG with an EXIF block: IFD0 → Exif IFD → DateTimeOriginal, in either byte order. */
const exifJpeg = (date: string, little = false, withPointer = true) => {
  const bytes: number[] = []
  const u16 = (value: number) =>
    little ? bytes.push(value & 0xff, value >> 8) : bytes.push(value >> 8, value & 0xff)
  const u32 = (value: number) =>
    little
      ? bytes.push(value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, value >>> 24)
      : bytes.push(value >>> 24, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff)
  const ascii = [...date].map((char) => char.charCodeAt(0)).concat(0)
  // TIFF: header (8), IFD0 with one entry (2 + 12 + 4), Exif IFD with one entry (2 + 12 + 4), text.
  const tiff: number[] = []
  bytes.length = 0
  u16(little ? 0x4949 : 0x4d4d)
  u16(42)
  u32(8)
  u16(1)
  u16(withPointer ? 0x8769 : 0x0132)
  u16(withPointer ? 4 : 2)
  u32(withPointer ? 1 : ascii.length)
  u32(withPointer ? 26 : 26)
  u32(0)
  if (withPointer) {
    u16(1)
    u16(0x9003)
    u16(2)
    u32(ascii.length)
    u32(44)
    u32(0)
  }
  tiff.push(...bytes, ...ascii)
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]
  const size = app1.length + 2
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, size >> 8, size & 0xff, ...app1, 0xff, 0xda])
    .buffer
}

describe('takenAtFromBytes', () => {
  it('reads DateTimeOriginal as local time, in big- and little-endian files', () => {
    const expected = new Date(2026, 11, 14, 19, 42, 5)
    expect(takenAtFromBytes(exifJpeg('2026:12:14 19:42:05'))).toEqual(expected)
    expect(takenAtFromBytes(exifJpeg('2026:12:14 19:42:05', true))).toEqual(expected)
  })

  it("falls back on IFD0's DateTime", () => {
    expect(takenAtFromBytes(exifJpeg('2026:12:01 08:00:00', false, false))).toEqual(
      new Date(2026, 11, 1, 8),
    )
  })

  it('says nothing for a file that is not a JPEG or has no EXIF', () => {
    expect(takenAtFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer)).toBeNull()
    expect(takenAtFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]).buffer)).toBeNull()
  })
})

describe('parseExifDate', () => {
  it('needs the EXIF layout', () => {
    expect(parseExifDate('2026-12-14 19:42:05')).toBeNull()
    expect(parseExifDate(null)).toBeNull()
    expect(parseExifDate('0000:00:00 00:00:00')).toBeNull()
  })
})

describe('readPhotoTakenAt', () => {
  const now = new Date(2026, 11, 16, 12)

  it("uses the photo's EXIF date", async () => {
    const file = new File([exifJpeg('2026:12:14 19:42:05')], 'meal.jpg', {
      type: 'image/jpeg',
      lastModified: now.getTime(),
    })
    expect(await readPhotoTakenAt(file, now)).toEqual(new Date(2026, 11, 14, 19, 42, 5))
  })

  it("uses the file's date only when it is clearly older than now", async () => {
    const old = new File(['x'], 'meal.png', { lastModified: new Date(2026, 11, 15, 13).getTime() })
    expect(await readPhotoTakenAt(old, now)).toEqual(new Date(2026, 11, 15, 13))
    const fresh = new File(['x'], 'meal.png', { lastModified: now.getTime() - 5_000 })
    expect(await readPhotoTakenAt(fresh, now)).toBeNull()
  })
})

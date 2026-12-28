import { describe, expect, it } from 'vitest'
import {
  centerCrop,
  clampCrop,
  cropAroundBox,
  moveCrop,
  zoomCrop,
  zoomOf,
} from './macros-thumbnail.entity'

const portrait = { width: 3000, height: 4000 }
const landscape = { width: 4000, height: 3000 }

describe('centerCrop', () => {
  it('takes the biggest square in the middle', () => {
    expect(centerCrop(portrait)).toEqual({ size: 3000, x: 0, y: 500 })
    expect(centerCrop(landscape)).toEqual({ size: 3000, x: 500, y: 0 })
  })
})

describe('cropAroundBox', () => {
  it('frames the food with a little room around it', () => {
    // Food in the top-left quarter of a landscape photo: 1000 × 750 px.
    const crop = cropAroundBox({ x: 0.1, y: 0.1, width: 0.25, height: 0.25 }, landscape)
    expect(crop.size).toBeCloseTo(1300)
    expect(crop.x).toBeCloseTo(400 + 500 - 650)
    expect(crop.y).toBeCloseTo(300 + 375 - 650)
  })

  it('stays inside the photo when the food is at an edge, or fills it', () => {
    expect(cropAroundBox({ x: 0, y: 0, width: 0.1, height: 0.1 }, landscape)).toMatchObject({
      x: 0,
      y: 0,
    })
    expect(cropAroundBox({ x: 0, y: 0, width: 1, height: 1 }, landscape)).toEqual({
      size: 3000,
      x: 500,
      y: 0,
    })
  })
})

describe('clampCrop', () => {
  it('keeps the crop in the photo and no smaller than a third of the short side', () => {
    expect(clampCrop({ size: 100, x: -50, y: 9999 }, landscape)).toEqual({
      size: 1000,
      x: 0,
      y: 2000,
    })
  })
})

describe('zoomCrop and moveCrop', () => {
  it('zooms around the centre, between 1× and 3×', () => {
    const start = centerCrop(landscape)
    const zoomed = zoomCrop(start, 2, landscape)
    expect(zoomed).toEqual({ size: 1500, x: 1250, y: 750 })
    expect(zoomOf(zoomed, landscape)).toBe(2)
    expect(zoomCrop(start, 10, landscape).size).toBe(1000)
    expect(zoomCrop(zoomed, 0.2, landscape)).toEqual(start)
  })

  it('moves by photo pixels, stopping at the edges', () => {
    const crop = { size: 1500, x: 1250, y: 750 }
    expect(moveCrop(crop, 100, -100, landscape)).toEqual({ size: 1500, x: 1350, y: 650 })
    expect(moveCrop(crop, 99999, 99999, landscape)).toEqual({ size: 1500, x: 2500, y: 1500 })
  })
})

import type { FallingEffect } from '@/lib/hub-prefs/hub-prefs.entity'

/** One flake, drop, petal or light: where it is (0 to 1), how near, and its own rhythm. */
export type FallingBit = { x: number; y: number; near: number; phase: number }

/** The colours to draw with, read from the canvas's own CSS so they follow light and dark. */
export type FallingInk = { fill: string; edge: string }

type Frame = {
  pen: CanvasRenderingContext2D
  width: number
  height: number
  /** Milliseconds since the page opened, and since the last frame. */
  time: number
  passed: number
  ink: FallingInk
}

const COUNTS: Record<Exclude<FallingEffect, 'none'>, number> = {
  snow: 95,
  rain: 130,
  petals: 34,
  fireflies: 36,
}
const NARROW = 760
const FULL_CIRCLE = Math.PI * 2

/** How many to draw: a phone's narrow screen needs about half. */
export const bitCount = (effect: FallingEffect, width: number) =>
  effect === 'none' ? 0 : Math.round(COUNTS[effect] * (width < NARROW ? 0.55 : 1))

export const createBits = (count: number, random: () => number = Math.random): FallingBit[] =>
  Array.from({ length: count }, () => ({
    x: random(),
    y: random(),
    // Squared, so most are far away and small.
    near: random() ** 2,
    phase: random() * 7,
  }))

/** `rgb(1, 2, 3)` as computed styles give it, at another strength. */
export const withAlpha = (colour: string, alpha: number) => {
  const [red, green, blue] = colour.match(/[\d.]+/g) ?? []
  return blue === undefined ? colour : `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

const drawSnow = (bit: FallingBit, { pen, width, height, time, passed, ink }: Frame) => {
  bit.y += passed * (0.000018 + bit.near * 0.00006)
  bit.x += Math.sin(time / 3000 + bit.near * 9) * passed * 0.000008
  pen.globalAlpha = 0.3 + bit.near * 0.6
  pen.fillStyle = ink.fill
  pen.shadowColor = ink.edge
  pen.shadowBlur = 4
  pen.beginPath()
  pen.arc(bit.x * width, bit.y * height, 0.8 + bit.near * 2.4, 0, FULL_CIRCLE)
  pen.fill()
  pen.shadowBlur = 0
}

const drawRain = (bit: FallingBit, { pen, width, height, passed, ink }: Frame) => {
  bit.y += passed * (0.0006 + bit.near * 0.0006)
  bit.x -= passed * 0.00003
  const length = 12 + bit.near * 20
  pen.globalAlpha = 0.16 + bit.near * 0.34
  pen.strokeStyle = ink.fill
  pen.lineWidth = 0.7 + bit.near * 0.9
  pen.beginPath()
  pen.moveTo(bit.x * width, bit.y * height)
  pen.lineTo(bit.x * width + length * 0.09, bit.y * height - length)
  pen.stroke()
}

const drawPetal = (bit: FallingBit, { pen, width, height, time, passed, ink }: Frame) => {
  bit.y += passed * (0.00003 + bit.near * 0.00005)
  bit.x += passed * (0.000012 + Math.sin(time / 1700 + bit.phase) * 0.00003)
  const size = 4 + bit.near * 5
  pen.save()
  pen.translate(bit.x * width, bit.y * height)
  pen.rotate((time / 1500) * (bit.near + 0.3) + bit.phase)
  // Turning over as it falls: squashed one way, then open again.
  pen.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(time / 1100 + bit.phase)))
  pen.globalAlpha = 0.85
  pen.fillStyle = ink.fill
  pen.beginPath()
  pen.moveTo(-size, 0)
  pen.quadraticCurveTo(0, -size, size, 0)
  pen.quadraticCurveTo(0, size, -size, 0)
  pen.fill()
  pen.restore()
}

const drawFirefly = (bit: FallingBit, { pen, width, height, time, passed, ink }: Frame) => {
  bit.x += Math.sin(time / 2300 + bit.phase) * passed * 0.00002
  bit.y += Math.cos(time / 1900 + bit.phase * 2) * passed * 0.00002
  const radius = 9 + bit.near * 11
  const x = bit.x * width
  // They keep to the lower part, among the trees.
  const y = (0.35 + bit.y * 0.65) * height
  const glow = pen.createRadialGradient(x, y, 0, x, y, radius)
  glow.addColorStop(0, ink.fill)
  glow.addColorStop(0.18, withAlpha(ink.edge, 0.6))
  glow.addColorStop(1, withAlpha(ink.edge, 0))
  pen.globalAlpha = Math.max(0, Math.sin(time / 1100 + bit.phase * 3))
  pen.fillStyle = glow
  pen.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

const DRAW: Record<Exclude<FallingEffect, 'none'>, (bit: FallingBit, frame: Frame) => void> = {
  snow: drawSnow,
  rain: drawRain,
  petals: drawPetal,
  fireflies: drawFirefly,
}

/** What left one edge comes back at the other, so the number on screen stays the same. */
export const wrapBit = (bit: FallingBit, random: () => number = Math.random) => {
  if (bit.y > 1.04) {
    bit.y = -0.04
    bit.x = random()
  }
  if (bit.x > 1.03) bit.x = -0.02
  if (bit.x < -0.03) bit.x = 1.02
}

/** Moves everything on a little and draws it. */
export const drawFrame = (
  effect: Exclude<FallingEffect, 'none'>,
  bits: readonly FallingBit[],
  frame: Frame,
) => {
  frame.pen.clearRect(0, 0, frame.width, frame.height)
  for (const bit of bits) {
    wrapBit(bit)
    DRAW[effect](bit, frame)
  }
  frame.pen.globalAlpha = 1
}

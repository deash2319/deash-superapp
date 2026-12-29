const SVG = 'http://www.w3.org/2000/svg'

/** What the bent rim of one card is worked out from. */
export type LensShape = { width: number; height: number; radius: number }

/** How far in from the edge the glass bends, in pixels. */
export const lensBand = (radius: number) => Math.max(6, radius * 0.95)

/**
 * How far a point is pushed, from -1 to 1 each way: nothing in the middle, most at the rim, always
 * towards the centre. The distance is to a rectangle with rounded corners.
 */
export const lensPush = ({ width, height, radius }: LensShape, x: number, y: number) => {
  const left = x - width / 2
  const top = y - height / 2
  const beyondX = Math.abs(left) - (width / 2 - radius)
  const beyondY = Math.abs(top) - (height / 2 - radius)
  const cornerX = Math.max(beyondX, 0)
  const cornerY = Math.max(beyondY, 0)
  const corner = Math.hypot(cornerX, cornerY)
  const distance = corner + Math.min(Math.max(beyondX, beyondY), 0) - radius
  const strength = Math.max(0, 1 + distance / lensBand(radius)) ** 2.2
  // Along a straight edge the push is straight in; round a corner it turns with the corner.
  const towardsX = corner ? cornerX / corner : Number(beyondX > beyondY)
  const towardsY = corner ? cornerY / corner : Number(beyondX <= beyondY)
  return { x: -Math.sign(left) * towardsX * strength, y: -Math.sign(top) * towardsY * strength }
}

/**
 * Whether the browser can bend what is behind a card. Only Chromium runs an SVG filter on a
 * backdrop; Safari says it supports the property and then draws nothing, so the engine is checked.
 */
export const canBendGlass = () =>
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('backdrop-filter', 'url(#lens)') &&
  /Chrome\//.test(navigator.userAgent)

/** The push of every point as a picture: red is sideways, green is up and down, 128 is none. */
const lensMap = (shape: LensShape) => {
  // Large cards get a coarser map; it is smooth, so nobody can tell.
  const step = shape.width * shape.height > 250_000 ? 3 : 2
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(shape.width / step)
  canvas.height = Math.ceil(shape.height / step)
  const pen = canvas.getContext('2d')
  if (!pen) return null
  const image = pen.createImageData(canvas.width, canvas.height)
  for (let row = 0; row < canvas.height; row += 1) {
    for (let column = 0; column < canvas.width; column += 1) {
      const push = lensPush(shape, (column + 0.5) * step, (row + 0.5) * step)
      const at = (row * canvas.width + column) * 4
      image.data[at] = 128 + push.x * 127
      image.data[at + 1] = 128 + push.y * 127
      image.data[at + 2] = 128
      image.data[at + 3] = 255
    }
  }
  pen.putImageData(image, 0, 0)
  return canvas.toDataURL()
}

const node = (name: string, attributes: Record<string, string | number>, ...children: Node[]) => {
  const element = document.createElementNS(SVG, name)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value))
  element.append(...children)
  return element
}

/** The SVG filter that blurs what is behind a card and bends it near the card's edge. */
export const createLensFilter = (id: string, shape: LensShape) => {
  const map = lensMap(shape)
  if (!map) return null
  const size = { width: shape.width, height: shape.height }
  return node(
    'filter',
    {
      id,
      x: 0,
      y: 0,
      ...size,
      filterUnits: 'userSpaceOnUse',
      primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB',
    },
    node('feImage', { href: map, ...size, preserveAspectRatio: 'none', result: 'map' }),
    node('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 5, result: 'soft' }),
    node('feDisplacementMap', {
      in: 'soft',
      in2: 'map',
      scale: lensBand(shape.radius) * 2.4,
      xChannelSelector: 'R',
      yChannelSelector: 'G',
    }),
  )
}

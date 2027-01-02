import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import type { FoundBook, FoundCover } from '../domain/nook-lookup.entity'

export type Motif = 'suns' | 'waves' | 'bands' | 'leaves' | 'moon' | 'grid'

/** The picture of each made-up cover, inside a 200 by 300 frame and under the title. */
const MOTIFS: Record<Motif, (ink: string) => string> = {
  suns: (ink) =>
    [0, 1, 2]
      .flatMap((row) =>
        [0, 1, 2, 3].map(
          (at) => `<circle cx="${40 + at * 40}" cy="${140 + row * 42}" r="14" fill="#f0913a"/>`,
        ),
      )
      .join('') + `<path d="M0 262q50-22 100 0t100 0v38H0z" fill="${ink}"/>`,
  waves: (ink) =>
    [150, 185, 220, 255]
      .map(
        (y, at) =>
          `<path d="M0 ${y}q50-24 100 0t100 0v${300 - y}H0z" fill="${ink}" opacity="${0.25 + at * 0.2}"/>`,
      )
      .join(''),
  bands: (ink) =>
    [0, 1, 2, 3, 4]
      .map(
        (at) =>
          `<rect x="0" y="${150 + at * 32}" width="200" height="14" fill="${ink}" opacity=".7"/>`,
      )
      .join(''),
  leaves: (ink) =>
    [30, 80, 130, 175]
      .map(
        (x, at) =>
          `<path d="M${x} 300q-34-70 0-${140 - at * 12}q34 70 0 ${140 - at * 12}" fill="${ink}" opacity="${0.55 + at * 0.1}"/>`,
      )
      .join(''),
  moon: (ink) =>
    `<circle cx="100" cy="205" r="52" fill="${ink}"/><circle cx="122" cy="192" r="46" fill="currentColor"/>`,
  grid: (ink) =>
    [0, 1, 2, 3]
      .flatMap((row) =>
        [0, 1, 2, 3].map(
          (at) =>
            `<rect x="${24 + at * 40}" y="${140 + row * 36}" width="30" height="24" fill="${ink}" opacity="${(at * 3 + row) % 5 === 0 ? 1 : 0.16}"/>`,
        ),
      )
      .join(''),
}

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')

/** Words on lines short enough for a cover. */
const inLines = (title: string) =>
  title.split(' ').reduce<string[]>((lines, word) => {
    const last = lines.at(-1)
    if (last !== undefined && `${last} ${word}`.length <= 11) {
      return [...lines.slice(0, -1), `${last} ${word}`]
    }
    return [...lines, word]
  }, [])

type CoverSketch = { title: string; colour: string; ink: string; motif: Motif }

/** A made-up book cover as an address an `<img>` can show. */
export const drawCover = ({ title, colour, ink, motif }: CoverSketch) => {
  const lines = inLines(title)
    .map((line, at) => `<text x="100" y="${46 + at * 30}">${escape(line)}</text>`)
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300" viewBox="0 0 200 300" color="${colour}"><rect width="200" height="300" fill="${colour}"/>${MOTIFS[motif](ink)}<g fill="${ink}" font-family="Georgia,serif" font-weight="700" font-size="28" text-anchor="middle">${lines}</g></svg>`
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

type CatalogueEntry = Omit<FoundBook, 'thumbnail'> & { covers: Omit<CoverSketch, 'title'>[] }

const CATALOGUE: CatalogueEntry[] = [
  {
    key: '/works/OL1W',
    title: 'The Glass Harbour',
    author: 'N. Quill',
    pages: 352,
    genre: 'Mystery',
    year: 2021,
    covers: [
      { colour: '#1f6690', ink: '#eaf4fb', motif: 'waves' },
      { colour: '#f4c531', ink: '#1b3b6f', motif: 'grid' },
      { colour: '#7a1f2b', ink: '#f6ddc2', motif: 'moon' },
      { colour: '#eef0e6', ink: '#2c6e3c', motif: 'leaves' },
    ],
  },
  {
    key: '/works/OL2W',
    title: 'Glass Houses',
    author: 'Orla Finch',
    pages: 288,
    genre: 'Fiction',
    year: 2018,
    covers: [{ colour: '#2c3a2e', ink: '#d8e6c8', motif: 'leaves' }],
  },
  {
    key: null,
    title: 'A Field Guide to Quiet',
    author: 'Bea Lund',
    pages: null,
    genre: null,
    year: 2024,
    covers: [],
  },
]

const coversOf = ({ title, year, pages, covers }: CatalogueEntry): FoundCover[] =>
  covers.map((cover, at) => {
    const url = drawCover({ title, ...cover })
    return {
      url,
      thumbnail: url,
      pages: pages === null ? null : pages + at * 8,
      year: year === null ? null : year + at,
      binding: at === 1 ? 'Hardcover' : 'Paperback',
    }
  })

/** Stands in for the real catalogues on sample data: a few made-up books, found by any word. */
export const createMockLookup = () => ({
  searchBooks: async (words: string): Promise<Result<FoundBook[], NookError>> => {
    const wanted = words.trim().toLowerCase()
    const found = CATALOGUE.filter(({ title, author }) =>
      `${title} ${author}`.toLowerCase().includes(wanted),
    )
    return {
      ok: true,
      value: found.map((entry) => {
        const { key, title, author, pages, genre, year } = entry
        const thumbnail = coversOf(entry)[0]?.url ?? null
        return { key, title, author, pages, genre, year, thumbnail }
      }),
    }
  },
  findCovers: async ({ title }: { title: string }): Promise<Result<FoundCover[], NookError>> => {
    const entry = CATALOGUE.find((each) => each.title === title)
    return { ok: true, value: entry ? coversOf(entry) : [] }
  },
  loadCover: async (
    url: string,
  ): Promise<Result<{ mimeType: string; base64: string }, NookError>> => {
    const [, mimeType, base64] = /^data:([^;]+);base64,(.+)$/.exec(url) ?? []
    return mimeType && base64
      ? { ok: true, value: { mimeType, base64 } }
      : { ok: false, error: 'lookup-failed' }
  },
})

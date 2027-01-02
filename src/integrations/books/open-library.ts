import 'server-only'
import { z } from 'zod'
import { fetchCatalogue } from './books-fetch'
import type { CatalogueCover, CatalogueResult } from './books.types'

const SITE = 'https://openlibrary.org'
const RESULTS = 12
const EDITIONS = 100
const WORK = /^\/works\/OL\d+W$/

// Volunteers fill the catalogue in, so any field can be missing or odd; one bad value is dropped
// rather than losing the book.
const searchSchema = z.object({
  docs: z.array(
    z.object({
      key: z.string().regex(WORK),
      title: z.string().min(1),
      author_name: z.array(z.string()).optional().catch(undefined),
      cover_i: z.number().positive().optional().catch(undefined),
      number_of_pages_median: z.number().positive().optional().catch(undefined),
      first_publish_year: z.number().optional().catch(undefined),
      subject: z.array(z.string()).optional().catch(undefined),
    }),
  ),
})

const editionsSchema = z.object({
  entries: z.array(
    z.object({
      covers: z.array(z.number().nullable()).optional().catch(undefined),
      number_of_pages: z.number().positive().optional().catch(undefined),
      publish_date: z.string().optional().catch(undefined),
      physical_format: z.string().optional().catch(undefined),
      languages: z
        .array(z.object({ key: z.string() }))
        .optional()
        .catch(undefined),
    }),
  ),
})

/** Covers asked for by their own id have no limit on requests, unlike by ISBN. */
const coverUrl = (id: number, size: 'M' | 'L') =>
  `https://covers.openlibrary.org/b/id/${id}-${size}.jpg`

/** "Paperback / softback" and "Mass Market Paperback" are both a paperback. */
const bindingOf = (format?: string) => {
  if (!format) return null
  if (/paper|soft/i.test(format)) return 'Paperback'
  if (/hard/i.test(format)) return 'Hardcover'
  return /e-?book|kindle|electronic/i.test(format) ? 'E-book' : null
}

const yearIn = (text?: string) => {
  const found = /\b(1[5-9]|20)\d{2}\b/.exec(text ?? '')
  return found ? Number(found[0]) : null
}

/** Searches Open Library by title, author or both. */
export const searchOpenLibrary = async (words: string): Promise<CatalogueResult[]> => {
  const query = new URLSearchParams({
    q: words,
    limit: String(RESULTS),
    fields: 'key,title,author_name,cover_i,number_of_pages_median,first_publish_year,subject',
  })
  const { docs } = searchSchema.parse(await fetchCatalogue(`${SITE}/search.json?${query}`))
  return docs.map((doc) => ({
    key: doc.key,
    title: doc.title,
    author: doc.author_name?.slice(0, 2).join(' and ') || null,
    pages: doc.number_of_pages_median ? Math.round(doc.number_of_pages_median) : null,
    subjects: doc.subject ?? [],
    year: doc.first_publish_year ?? null,
    thumbnail: doc.cover_i ? coverUrl(doc.cover_i, 'M') : null,
  }))
}

/** Every cover of a work, English editions first and newer ones before older. */
export const openLibraryCovers = async (key: string): Promise<CatalogueCover[]> => {
  if (!WORK.test(key)) return []
  const { entries } = editionsSchema.parse(
    await fetchCatalogue(`${SITE}${key}/editions.json?limit=${EDITIONS}`),
  )
  const isForeign = (languages?: { key: string }[]) =>
    languages !== undefined &&
    languages.length > 0 &&
    !languages.some((language) => language.key === '/languages/eng')
  return entries
    .map((entry) => ({
      entry,
      year: yearIn(entry.publish_date),
      foreign: Number(isForeign(entry.languages)),
    }))
    .sort((a, b) => a.foreign - b.foreign || (b.year ?? 0) - (a.year ?? 0))
    .flatMap(({ entry, year }) =>
      // Only an edition's first cover is its front; -1 stands for one that was taken down.
      (entry.covers ?? [])
        .filter((id): id is number => id !== null && id > 0)
        .slice(0, 1)
        .map((id) => ({
          url: coverUrl(id, 'L'),
          thumbnail: coverUrl(id, 'M'),
          pages: entry.number_of_pages ? Math.round(entry.number_of_pages) : null,
          year,
          binding: bindingOf(entry.physical_format),
        })),
    )
}

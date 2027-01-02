import 'server-only'
import { z } from 'zod'
import { fetchCatalogue } from './books-fetch'
import type { CatalogueCover, CatalogueResult } from './books.types'

const RESULTS = '10'

const volumesSchema = z.object({
  items: z
    .array(
      z.object({
        volumeInfo: z.object({
          title: z.string().catch(''),
          authors: z.array(z.string()).optional().catch(undefined),
          pageCount: z.number().positive().optional().catch(undefined),
          publishedDate: z.string().optional().catch(undefined),
          categories: z.array(z.string()).optional().catch(undefined),
          imageLinks: z.object({ thumbnail: z.string().optional() }).optional().catch(undefined),
        }),
      }),
    )
    .optional(),
})

/** Google gives plain http addresses with a page-curl drawn on; neither is wanted. */
const tidyLink = (link?: string) => {
  if (!link || !URL.canParse(link)) return null
  const url = new URL(link)
  if (url.hostname !== 'books.google.com') return null
  url.protocol = 'https:'
  url.searchParams.delete('edge')
  return url.toString()
}

const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

const readVolumes = async (q: string, key: string) => {
  const query = new URLSearchParams({ q, maxResults: RESULTS, printType: 'books', key })
  const volumes = volumesSchema.parse(
    await fetchCatalogue(`https://www.googleapis.com/books/v1/volumes?${query}`),
  )
  return (volumes.items ?? [])
    .filter(({ volumeInfo }) => volumeInfo.title !== '')
    .map(({ volumeInfo: info }) => ({
      title: info.title,
      author: info.authors?.slice(0, 2).join(' and ') || null,
      pages: info.pageCount ?? null,
      year: Number(info.publishedDate?.slice(0, 4)) || null,
      subjects: info.categories ?? [],
      link: tidyLink(info.imageLinks?.thumbnail),
    }))
}

/** Searches Google Books, for what Open Library does not have yet. */
export const searchGoogleBooks = async (words: string, key: string): Promise<CatalogueResult[]> =>
  (await readVolumes(words, key)).map(({ link, ...book }) => ({
    ...book,
    key: null,
    thumbnail: link,
  }))

/** Google's covers of a book, leaving out summaries and study guides that share its title. */
export const googleCovers = async (
  { title, author }: { title: string; author: string | null },
  key: string,
): Promise<CatalogueCover[]> => {
  const quoted = (text: string) => `"${text.replaceAll('"', '')}"`
  const q = [
    `intitle:${quoted(title)}`,
    author && `inauthor:${quoted(author.split(' and ')[0] ?? author)}`,
  ]
  const volumes = await readVolumes(q.filter(Boolean).join(' '), key)
  return volumes.flatMap((volume) =>
    volume.link && plain(volume.title).startsWith(plain(title))
      ? [
          {
            url: volume.link,
            thumbnail: volume.link,
            pages: volume.pages,
            year: volume.year,
            binding: null,
          },
        ]
      : [],
  )
}

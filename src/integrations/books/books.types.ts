/** A book as a catalogue lists it. */
export type CatalogueResult = {
  /** Open Library's id for the work; null for a book only Google has. */
  key: string | null
  title: string
  author: string | null
  pages: number | null
  /** The catalogue's own subjects, as messy as they come. */
  subjects: string[]
  year: number | null
  thumbnail: string | null
}

/** One edition's cover. */
export type CatalogueCover = {
  url: string
  thumbnail: string
  pages: number | null
  year: number | null
  binding: string | null
}

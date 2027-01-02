'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Book } from '../../domain/nook-book.entity'
import type { FoundCover } from '../../domain/nook-lookup.entity'
import {
  PLAIN_CHOICE,
  useNookCoverReader,
  type ChosenCover,
} from '../hooks/use-nook-cover-reader.hook'
import { attempt, copyFor, useNookStore, type BookToFind } from '../hooks/use-nook-store.hook'
import { NookCover } from './nook-cover.component'
import { NookAction } from './nook-header.component'
import { NookOwnCover } from './nook-own-cover.component'
import { NookSpine } from './nook-spine.component'

type Lookup = { covers: FoundCover[]; error: string | null }

type NookCoverPickerProps = {
  book: BookToFind
  /** How thick to draw the spine. */
  pages: number | null
  chosen: ChosenCover | null
  onChoose: (cover: ChosenCover) => void
  /** True while covers are looked for or one is fetched, when there is nothing to save yet. */
  onBusy: (isBusy: boolean) => void
  /** The edition whose cover was tapped, for its page count. */
  onEdition?: (cover: FoundCover) => void
}

/** What is known of an edition: "Paperback", "384 pages", "2024". */
const factsOf = (cover: FoundCover) =>
  [cover.binding, cover.pages && `${cover.pages} pages`, cover.year].filter(Boolean)

/**
 * Three to five covers found for a book. The picked one is shown large beside the spine made from
 * it; the first is picked to begin with.
 */
export const NookCoverPicker = ({
  book: { title, author, key },
  pages,
  chosen,
  onChoose,
  onBusy,
  onEdition,
}: NookCoverPickerProps) => {
  const { app } = useNookStore()
  const { fromCatalogue } = useNookCoverReader()
  const [lookup, setLookup] = useState<Lookup | null>(null)
  const [picked, setPicked] = useState<FoundCover | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [isReading, setIsReading] = useState(false)
  const [isOwnOpen, setIsOwnOpen] = useState(false)
  // Only the last cover tapped counts, however slowly an earlier one arrives.
  const latest = useRef(0)

  const pick = useCallback(
    async (cover: FoundCover) => {
      latest.current += 1
      const mine = latest.current
      setPicked(cover)
      setFailed(null)
      setIsReading(true)
      onBusy(true)
      onEdition?.(cover)
      const read = await fromCatalogue(cover)
      if (mine !== latest.current) return
      onChoose(read ?? PLAIN_CHOICE)
      if (!read) setFailed('That cover could not be fetched. Pick another, or add your own.')
      setIsReading(false)
      onBusy(false)
    },
    [fromCatalogue, onBusy, onChoose, onEdition],
  )

  const start = useRef({ pick, onBusy })
  useEffect(() => {
    start.current = { pick, onBusy }
  })
  useEffect(() => {
    let isCurrent = true
    void attempt(() => app.findCovers({ title, author, key })).then((result) => {
      if (!isCurrent) return
      setLookup(
        result.ok
          ? { covers: result.value, error: null }
          : { covers: [], error: copyFor(result.error) },
      )
      const first = result.ok ? result.value[0] : undefined
      // Your own may have been added while the search ran; that one stays.
      if (latest.current > 0) return
      if (first) void start.current.pick(first)
      else start.current.onBusy(false)
    })
    return () => {
      isCurrent = false
    }
  }, [app, title, author, key])

  const shown = chosen ?? PLAIN_CHOICE
  const preview: Pick<Book, 'id' | 'title' | 'author' | 'pages' | 'cover' | 'coverSrc'> = {
    id: title,
    title,
    author,
    pages,
    cover: { path: null, url: null, ...shown.colours },
    coverSrc: isReading && picked ? picked.thumbnail : shown.src,
  }

  return (
    <section aria-label="Cover" className="flex flex-col gap-4">
      <div className="flex items-end gap-4">
        <NookCover book={preview} className="w-38" />
        <NookSpine book={preview} scale={1.2} />
        {picked && (
          <ul className="min-w-0 flex-1 text-sm text-muted-foreground first:[&>li]:font-semibold first:[&>li]:text-foreground">
            {factsOf(picked).map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        )}
      </div>

      {lookup === null && (
        <p role="status" className="text-sm text-muted-foreground">
          Looking for covers…
        </p>
      )}
      {lookup && lookup.covers.length > 0 && (
        <div role="radiogroup" aria-label="Covers found" className="flex gap-3">
          {lookup.covers.map((cover, at) => (
            <label
              key={cover.url}
              className="w-16 min-w-0 shrink cursor-pointer border-b-3 border-transparent pb-2 has-checked:border-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input
                type="radio"
                name="cover"
                className="sr-only"
                aria-label={`Cover ${at + 1}${[...factsOf(cover)].map((fact) => `, ${fact}`).join('')}`}
                checked={picked?.url === cover.url}
                onChange={() => void pick(cover)}
              />
              <NookCover
                book={{ ...preview, title, author, coverSrc: cover.thumbnail }}
                className="w-full"
              />
            </label>
          ))}
        </div>
      )}
      {(failed ?? lookup?.error) && (
        <p role="alert" className="text-sm text-destructive">
          {failed ?? lookup?.error}
        </p>
      )}
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        {lookup && lookup.covers.length === 0 ? 'No covers found for this one.' : 'None of these?'}
        <NookAction onClick={() => setIsOwnOpen(true)}>Add your own</NookAction>
      </p>
      <NookOwnCover
        title={title}
        author={author}
        isOpen={isOwnOpen}
        onClose={() => setIsOwnOpen(false)}
        onChoose={(cover) => {
          latest.current += 1
          setPicked(null)
          setFailed(null)
          setIsReading(false)
          onChoose(cover)
          onBusy(false)
        }}
      />
    </section>
  )
}

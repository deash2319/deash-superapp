'use client'

import Link from 'next/link'
import { useState } from 'react'
import { yearOf } from '../../domain/nook-day.entity'
import { statsFor, type NookStats } from '../../domain/nook-stats.entity'
import { NookCover } from '../components/nook-cover.component'
import { NookGoalSheet } from '../components/nook-goal-sheet.component'
import { NookHeading, NOOK_TITLE } from '../components/nook-header.component'
import { NookHero, NookPage } from '../components/nook-page.component'
import { NookPile } from '../components/nook-pile.component'
import { useNookLibrary } from '../hooks/use-nook-library.hook'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Mostly mystery, then romance and memoir." */
export const genreWords = (genres: NookStats['genres']) => {
  const [first, ...rest] = genres.slice(0, 3).map(({ genre }) => genre.toLowerCase())
  if (!first) return 'Your finished books have no genre yet.'
  return rest.length === 0 ? `All ${first}.` : `Mostly ${first}, then ${rest.join(' and ')}.`
}

const Figure = ({ value, label }: { value: string; label: string }) => (
  <div className="flex flex-col-reverse">
    <dt className="text-sm text-muted-foreground">{label}</dt>
    <dd className="font-(family-name:--nook-serif) text-3xl font-medium tabular-nums">{value}</dd>
  </div>
)

/** A year of reading: the goal, the pile of finished books, and what they add up to. */
export const NookStatsScreen = () => {
  const { books, reviews, goals, streak, today } = useNookLibrary()
  const thisYear = yearOf(today)
  const [year, setYear] = useState<number | null>(thisYear)
  const [isGoalOpen, setIsGoalOpen] = useState(false)
  const stats = statsFor(books, reviews, year)
  const goal = goals.find((each) => each.year === year)
  // Only years with something in them, and this one.
  const years = [
    ...new Set([
      thisYear,
      ...statsFor(books, [], null).finished.map((book) => yearOf(book.finishedOn ?? today)),
    ]),
  ].sort((a, b) => b - a)
  const count = stats.finished.length

  return (
    <>
      <NookHero className="flex flex-col gap-5 overflow-hidden">
        <div className="flex items-center justify-between gap-4">
          <h1 className={NOOK_TITLE}>{year ?? 'All time'}</h1>
          <div role="group" aria-label="Year" className="flex flex-wrap justify-end gap-x-4">
            {[...years, null]
              .filter((each) => each !== year)
              .map((each) => (
                <button
                  key={each ?? 'all'}
                  type="button"
                  onClick={() => setYear(each)}
                  className="min-h-11 rounded-sm text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-current/50 active:opacity-70"
                >
                  {each ?? 'All time'}
                </button>
              ))}
          </div>
        </div>
        <div className="flex items-baseline gap-3">
          <span className="font-(family-name:--nook-serif) text-[7rem] leading-[0.9] tracking-tighter">
            {count}
          </span>
          {year === thisYear ? (
            <button
              type="button"
              onClick={() => setIsGoalOpen(true)}
              className="min-h-11 rounded-sm text-left text-lg underline decoration-current/40 underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-current/50"
            >
              {goal ? `of ${goal.books} books` : 'Set a goal'}
            </button>
          ) : (
            <span className="text-lg">
              {goal ? `of ${goal.books} books` : count === 1 ? 'book' : 'books'}
            </span>
          )}
        </div>
        {count > 0 ? (
          <NookPile books={stats.finished} />
        ) : (
          <p className="pb-6">Books you finish pile up here.</p>
        )}
      </NookHero>
      <NookPage className="gap-5 pt-5">
        <dl className="flex justify-between">
          <Figure value={stats.pages.toLocaleString('en-SG')} label="pages" />
          <Figure value={stats.averageStars?.toFixed(1) ?? '–'} label="average rating" />
          <Figure value={String(streak)} label={streak === 1 ? 'day in a row' : 'days in a row'} />
        </dl>
        {stats.months.length > 0 && (
          <section aria-label="Month by month">
            <NookHeading>Month by month</NookHeading>
            <ul className="flex flex-wrap gap-x-7 gap-y-5">
              {stats.months.map(({ month, books: read }) => (
                <li key={month} className="flex flex-wrap items-end gap-2">
                  <span className="mr-1 text-sm text-muted-foreground">{MONTHS[month]}</span>
                  {read.map((book) => (
                    <Link
                      key={book.id}
                      href={`/nook/books/${book.id}`}
                      aria-label={book.title}
                      className="rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <NookCover book={book} className="w-10" />
                    </Link>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        )}
        {count > 0 && (
          <section aria-label="Genres">
            <NookHeading>Genres</NookHeading>
            <p>{genreWords(stats.genres)}</p>
          </section>
        )}
      </NookPage>
      {isGoalOpen && (
        <NookGoalSheet
          year={thisYear}
          books={goal?.books ?? null}
          isOpen
          onClose={() => setIsGoalOpen(false)}
        />
      )}
    </>
  )
}

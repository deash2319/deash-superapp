'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { starsLabel } from '../../domain/nook-review.entity'
import { NookCover } from '../components/nook-cover.component'
import { NookBack } from '../components/nook-header.component'
import { NookLook } from '../components/nook-look.component'
import { NookNotHere } from '../components/nook-not-here.component'
import { NookHero } from '../components/nook-page.component'
import { NookStarsInput } from '../components/nook-stars.component'
import { NookSwitch } from '../components/nook-switch.component'
import { useNookBook } from '../hooks/use-nook-book.hook'
import { useNookToday } from '../hooks/use-nook-library.hook'
import { useNookStore } from '../hooks/use-nook-store.hook'

const LINE =
  'w-full border-b border-current/30 bg-transparent py-2 outline-none placeholder:text-current/70 focus-visible:border-current'

type Found = NonNullable<ReturnType<typeof useNookBook>>

const Finish = ({ book, review, partnerName }: Found) => {
  const router = useRouter()
  const today = useNookToday()
  const { run } = useNookStore()
  const wasFinished = book.shelf === 'finished'
  const [finishedOn, setFinishedOn] = useState(book.finishedOn ?? today)
  const [halfStars, setHalfStars] = useState(review?.halfStars ?? null)
  const [line, setLine] = useState(review?.line ?? '')
  const [isHidden, setIsHidden] = useState(review?.isHidden ?? false)
  const [isSaving, setIsSaving] = useState(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setIsSaving(true)
    const saved = await run((app) =>
      app.finishBook({ bookId: book.id, finishedOn, halfStars, line, isHidden }),
    )
    setIsSaving(false)
    // Finished for the first time, it goes on the pile; a changed rating goes back to the book.
    if (saved) router.replace(wasFinished ? `/nook/books/${book.id}` : '/nook/stats')
  }

  return (
    <NookLook cover={book.cover}>
      {/* Down under the bottom bar too, over the room the page leaves for it. */}
      <NookHero className="-mb-[calc(6rem+env(safe-area-inset-bottom))] flex flex-1 flex-col pb-[calc(6rem+env(safe-area-inset-bottom))] lg:mb-6 lg:pb-8">
        <form onSubmit={(event) => void save(event)} className="flex flex-1 flex-col gap-4">
          <NookBack href={`/nook/books/${book.id}`} label={`Back to ${book.title}`} />
          <div className="flex flex-col items-center gap-4">
            {/* Smaller on a short phone, so that Save is there without scrolling. */}
            <NookCover book={book} className="w-[clamp(5rem,12dvh,9rem)] lg:w-36" />
            <h1 className="text-center font-(family-name:--nook-serif) text-4xl font-medium tracking-tight">
              {wasFinished ? 'Your rating' : 'You finished it'}
            </h1>
            <NookStarsInput value={halfStars} onChange={setHalfStars} />
            <p aria-hidden className="text-sm">
              {halfStars === null ? 'Slide along the stars, or leave them' : starsLabel(halfStars)}
            </p>
          </div>
          <label className="text-sm">
            Finished on
            <input
              type="date"
              required
              max={today}
              value={finishedOn}
              onChange={(event) => setFinishedOn(event.target.value)}
              className={`${LINE} block text-lg font-semibold`}
            />
          </label>
          <label className="text-sm">
            One line about it
            <textarea
              rows={1}
              maxLength={500}
              value={line}
              onChange={(event) => setLine(event.target.value)}
              className={`${LINE} block field-sizing-content resize-none font-(family-name:--nook-serif) text-2xl leading-snug`}
            />
          </label>
          <div className="[--background:var(--nook-cover)] [--primary:var(--nook-cover-ink)]">
            <NookSwitch
              label={`${partnerName ?? 'Your partner'} can see this`}
              isOn={!isHidden}
              onChange={(isOn) => setIsHidden(!isOn)}
            />
          </div>
          <button
            type="submit"
            disabled={isSaving || finishedOn === ''}
            className="bottom-[calc(5rem+env(safe-area-inset-bottom))] mt-auto [@media(min-height:740px)]:sticky lg:bottom-6 h-12 w-full shrink-0 rounded-md bg-(--nook-cover-ink) font-semibold text-(--nook-cover) outline-none focus-visible:ring-3 focus-visible:ring-current/50 active:opacity-80 disabled:opacity-50"
          >
            Save
          </button>
        </form>
      </NookHero>
    </NookLook>
  )
}

/** Finishes a book with the day, stars, a line and who may see them; also changes them later. */
export const NookFinishScreen = ({ bookId }: { bookId: string }) => {
  const found = useNookBook(bookId)
  return found?.isYours ? <Finish {...found} /> : <NookNotHere what="book" />
}

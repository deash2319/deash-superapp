'use client'

import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { Button } from '@/lib/ui/button'
import { NookHeader, NookHeading } from '../components/nook-header.component'
import { NookPage } from '../components/nook-page.component'
import { useNookStore } from '../hooks/use-nook-store.hook'

/** The screens a feedback note can be about. */
const FEEDBACK_SCREENS = [
  { path: '/nook', label: 'Library' },
  { path: '/nook/add', label: 'Add a book' },
  { path: '/nook/books', label: 'A book' },
  { path: '/nook/stats', label: 'Stats' },
  { path: '/nook/quotes', label: 'Quotes' },
  { path: '/nook/theirs', label: 'Partner’s books' },
  { path: '/nook/settings', label: 'Settings' },
] as const

const SOURCES = [
  { href: 'https://openlibrary.org', label: 'Open Library' },
  { href: 'https://books.google.com', label: 'Google Books' },
]

/** Feedback, where books are looked up, and on sample data a way to start again. */
export const NookSettingsScreen = () => {
  const { restart } = useNookStore()
  return (
    <NookPage className="gap-6">
      <NookHeader title="Settings" back={{ href: '/nook', label: 'Back to Library' }} />
      <FeedbackEntry appSlug="nook" screens={FEEDBACK_SCREENS} />
      <section aria-label="Books and covers">
        <NookHeading>Books and covers</NookHeading>
        <p className="text-muted-foreground">
          {'Found in '}
          {SOURCES.map(({ href, label }, at) => (
            <span key={href}>
              {at > 0 && ' and '}
              <a href={href} target="_blank" rel="noreferrer" className="text-primary underline">
                {label}
              </a>
            </span>
          ))}
          . Only what you type in the search is sent, never your library or notes.
        </p>
      </section>
      {restart && (
        <section aria-label="Sample data" className="flex flex-col gap-3">
          <NookHeading>Sample data</NookHeading>
          <p className="text-muted-foreground">
            These are made-up books, because no database is set up here. Nothing is saved.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => restart('sample')}>
              Reset sample
            </Button>
            <Button variant="secondary" onClick={() => restart('empty')}>
              Start empty
            </Button>
          </div>
        </section>
      )}
    </NookPage>
  )
}

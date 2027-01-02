'use client'

import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { AppThemePill } from '@/lib/ui/app-theme'
import { Button } from '@/lib/ui/button'
import { PinsPage, PinsTextButton, PinsTitle } from '../components/pins-page.component'
import { usePinsDecide } from '../hooks/use-pins-decide.hook'
import { usePinsStore } from '../hooks/use-pins-store.hook'

/** The screens a feedback note can be about. */
const FEEDBACK_SCREENS = [
  { path: '/pins/new', label: 'New' },
  { path: '/pins/settings', label: 'Settings' },
] as const

const SOURCES = [
  { href: 'https://www.onemap.gov.sg/legal/opendatalicence.html', label: 'OneMap' },
  { href: 'https://www.openstreetmap.org/copyright', label: 'OpenStreetMap' },
]

/** Light or dark, feedback, what was rejected, and where addresses come from. */
export const PinsSettingsScreen = () => {
  const { data, restart } = usePinsStore()
  const decide = usePinsDecide()
  const rejected = data.places
    .filter(({ status }) => status === 'rejected')
    .sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''))
  return (
    <PinsPage className="gap-8">
      <header className="flex items-center justify-between gap-4">
        <PinsTitle>Settings</PinsTitle>
        <AppThemePill />
      </header>
      <FeedbackEntry appSlug="pins" screens={FEEDBACK_SCREENS} />
      {rejected.length > 0 && (
        <section aria-label="Rejected">
          <PinsTitle level={2}>Rejected</PinsTitle>
          <ul className="pt-2">
            {rejected.map((place) => (
              <li
                key={place.id}
                className="flex min-h-12 items-center justify-between gap-4 border-b"
              >
                {place.name}
                <PinsTextButton
                  className="self-center"
                  aria-label={`Restore ${place.name}`}
                  onClick={() => void decide([place], 'waiting')}
                >
                  Restore
                </PinsTextButton>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-label="Addresses">
        <PinsTitle level={2}>Addresses</PinsTitle>
        <p className="pt-2 text-[15px] text-muted-foreground">
          {'Looked up in '}
          {SOURCES.map(({ href, label }, at) => (
            <span key={href}>
              {at > 0 && ' and '}
              <a href={href} target="_blank" rel="noreferrer" className="underline">
                {label}
              </a>
            </span>
          ))}
          . Only the address is sent, never who asked.
        </p>
      </section>
      {restart && (
        <section aria-label="Sample data" className="flex flex-col gap-3">
          <PinsTitle level={2}>Sample data</PinsTitle>
          <p className="text-[15px] text-muted-foreground">
            These places are made up, because no database is set up here. Nothing is saved.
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
    </PinsPage>
  )
}

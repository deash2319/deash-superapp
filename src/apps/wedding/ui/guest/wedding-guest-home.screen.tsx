'use client'

import { useRouter } from 'next/navigation'
import { daysBetween, formatLongDate } from '../../domain/wedding-day.entity'
import { sectionOf, type GuestPage } from '../../domain/wedding-guest-page.entity'
import { countdownLabel } from '../../domain/wedding-settings.entity'
import { leave } from '../../server/wedding-guest.actions'
import { WeddingGuestRsvpCard } from './wedding-guest-rsvp-card.component'
import { WeddingGuestSection } from './wedding-guest-section.component'
import { WeddingGuestSongs } from './wedding-guest-songs.component'
import { WeddingGuestStory } from './wedding-guest-story.component'
import { WeddingGuestWelcomeBack } from './wedding-guest-welcome-back.component'

/** Until a greeting is written for them. */
const fallbackGreeting = (name: string) => `Hi ${name}!`

/**
 * A guest's own page: a greeting just for them, the countdown, how we know them, our story,
 * everyone in their group to answer for, songs, and what's still to come (ADR-0018).
 */
export const WeddingGuestHomeScreen = ({ page }: { page: GuestPage }) => {
  const router = useRouter()
  const { me, wedding } = page
  const lastVisitAt = me.lastVisitAt ? new Date(me.lastVisitAt) : null
  const today = wedding?.today ?? ''
  // My own reply-by date when I was invited later, otherwise the shared one (ADR-0020).
  const replyBy =
    page.group.find((member) => member.id === me.id)?.replyBy ?? wedding?.replyBy ?? null
  const days = wedding?.date && today ? daysBetween(today, wedding.date) : null
  const section = (key: Parameters<typeof sectionOf>[1]) => sectionOf(page, key)
  const answerable = page.group.filter((member) => member.attendsChurch || member.attendsDinner)

  const signOut = async () => {
    await leave()
    router.refresh()
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col pb-16">
      <header className="relative bg-(--wedding-hero) px-6 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-8 text-center text-(--wedding-on-hero)">
        <button
          type="button"
          onClick={() => void signOut()}
          className="absolute top-[calc(0.75rem+env(safe-area-inset-top))] right-4 h-11 text-xs text-(--wedding-on-hero-muted) underline"
        >
          Not you? Leave
        </button>
        <p className="text-xs tracking-[0.2em] text-(--wedding-on-hero-muted) uppercase">
          Deon & Ash
        </p>
        <h1 className="wedding-display mt-2 text-4xl font-semibold">
          {section('greeting') && me.greeting ? me.greeting : fallbackGreeting(me.name)}
        </h1>
        {section('countdown') && wedding?.date && (
          <p className="mt-3 text-(--wedding-on-hero-muted)">
            {`${formatLongDate(wedding.date)} · ${countdownLabel(days)}`}
          </p>
        )}
      </header>

      <div className="pt-4">
        <WeddingGuestWelcomeBack me={me} />
      </div>

      {me.howWeKnow && (
        <WeddingGuestSection
          section={section('how_we_know')}
          title="How we know you"
          lastVisitAt={lastVisitAt}
        >
          <p className="whitespace-pre-line">{me.howWeKnow}</p>
        </WeddingGuestSection>
      )}

      {page.story.length > 0 && (
        <WeddingGuestSection section={section('story')} title="Our story" lastVisitAt={lastVisitAt}>
          <WeddingGuestStory story={page.story} />
        </WeddingGuestSection>
      )}

      <WeddingGuestSection section={section('rsvp')} title="Your RSVP" lastVisitAt={lastVisitAt}>
        {replyBy && (
          <p className="text-sm text-muted-foreground">{`Please reply by ${formatLongDate(replyBy)}.`}</p>
        )}
        {answerable.length > 1 && (
          <p className="text-sm text-muted-foreground">
            You can answer for everyone in your group.
          </p>
        )}
        <ul className="flex flex-col gap-3">
          {answerable.map((member) => (
            <WeddingGuestRsvpCard
              key={member.id}
              member={member}
              today={today}
              isMe={member.id === me.id}
            />
          ))}
        </ul>
      </WeddingGuestSection>

      <WeddingGuestSection
        section={section('songs')}
        title="Songs for the dance floor"
        lastVisitAt={lastVisitAt}
      >
        <p className="text-sm text-muted-foreground">What gets you on the dance floor?</p>
        <WeddingGuestSongs songs={page.songs} />
      </WeddingGuestSection>

      <WeddingGuestSection
        section={section('dietary')}
        title="Dietary needs"
        lastVisitAt={lastVisitAt}
      />
      <WeddingGuestSection
        section={section('location')}
        title="Getting there"
        lastVisitAt={lastVisitAt}
      />
      <WeddingGuestSection
        section={section('wishes')}
        title="Wishes and advice"
        lastVisitAt={lastVisitAt}
      />
    </main>
  )
}

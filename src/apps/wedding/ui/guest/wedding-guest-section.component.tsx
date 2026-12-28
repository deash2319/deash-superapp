import type { ReactNode } from 'react'
import { isNewSince, type Section } from '../../domain/wedding-guest-page.entity'

type GuestSectionProps = {
  section: Section | null
  title: string
  lastVisitAt: Date | null
  children?: ReactNode
}

/**
 * One part of the guest page: hidden ones don't show at all, coming-soon ones say "Check back
 * later", and one that went live since the last visit gets a "New" badge.
 */
export const WeddingGuestSection = ({
  section,
  title,
  lastVisitAt,
  children,
}: GuestSectionProps) => {
  if (!section || section.status === 'hidden') return null
  const isNew = isNewSince(section, lastVisitAt)
  return (
    <section aria-label={title} className="flex flex-col gap-3 px-6 py-6">
      <h2 className="wedding-display flex items-center gap-2 text-2xl font-semibold">
        {section.title ?? title}
        {isNew && (
          <span className="rounded-full bg-primary px-2 py-0.5 font-sans text-xs font-semibold text-primary-foreground">
            New
          </span>
        )}
      </h2>
      {section.status === 'coming_soon' ? (
        <p className="text-muted-foreground">
          {section.body ?? 'We’re still sorting this out. Check back later!'}
        </p>
      ) : (
        <>
          {section.body && <p className="whitespace-pre-line">{section.body}</p>}
          {children}
        </>
      )}
    </section>
  )
}

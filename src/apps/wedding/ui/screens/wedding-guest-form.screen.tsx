'use client'

import { useRouter } from 'next/navigation'
import { guestsOf } from '../../domain/wedding-invite.entity'
import { WeddingGuestForm } from '../components/wedding-guest-form.component'
import { WeddingBackHeader, WeddingMissing } from '../components/wedding-form-parts.component'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingGuestsScreen } from './wedding-guests.screen'

export { toInviteDraft } from '../components/wedding-guest-form.component'

const BACK = '/wedding/guests'

/**
 * Add a guest, couple or family, or change one: `inviteId` null adds. On a laptop the address
 * opens the guest list with this form in its side panel instead (ADR-0021, R6).
 */
export const WeddingGuestFormScreen = ({ inviteId }: { inviteId: string | null }) => {
  const router = useRouter()
  const { data } = useWeddingStore()
  const isDesktop = useWeddingIsDesktop()
  if (isDesktop) return <WeddingGuestsScreen initialOpen={inviteId ?? 'new'} />

  const invite = inviteId ? (data.invites.find((each) => each.id === inviteId) ?? null) : null
  const people = invite ? guestsOf(invite.id, data.guests) : []
  return (
    <main className="flex flex-1 flex-col">
      <WeddingBackHeader
        kicker="Guest list"
        title={inviteId ? (invite?.name ?? 'Guest') : 'Add guest'}
        backHref={BACK}
      />
      {inviteId && !invite ? (
        <WeddingMissing
          title="That guest is not on the list"
          backHref={BACK}
          backLabel="Back to the guest list"
        />
      ) : (
        <WeddingGuestForm
          key={invite?.id ?? 'new'}
          invite={invite}
          people={people}
          onDone={() => router.push(BACK)}
        />
      )}
    </main>
  )
}

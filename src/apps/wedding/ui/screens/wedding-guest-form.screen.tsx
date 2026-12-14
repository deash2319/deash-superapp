'use client'

import { ChevronLeftIcon, XIcon } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { EmptyState } from '@/lib/ui/states'
import {
  DIETARY_LABELS,
  DIETARY_NEEDS,
  NAME_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  RSVP_LABELS,
  type DietaryNeed,
  type Rsvp,
} from '../../domain/wedding.constants'
import {
  guestsOf,
  inviteDraftSchema,
  type Invite,
  type InviteDraft,
} from '../../domain/wedding-invite.entity'
import { WeddingChoice, WeddingChoiceGroup } from '../components/wedding-choice.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

const BACK = '/wedding/guests'
const RSVP_ORDER: readonly Rsvp[] = ['yes', 'no', 'waiting']
const LABEL = 'mt-4 mb-1.5 block text-[11px] tracking-[0.12em] text-muted-foreground uppercase'

type FormValues = {
  name: string
  people: string[]
  attendsChurch: boolean
  attendsDinner: boolean
  rsvp: Rsvp
  dietary: DietaryNeed[]
  dietaryOther: string
  showOther: boolean
  notes: string
}

const NEW_GUEST: FormValues = {
  name: '',
  people: [''],
  attendsChurch: true,
  attendsDinner: true,
  rsvp: 'waiting',
  dietary: [],
  dietaryOther: '',
  showOther: false,
  notes: '',
}

const valuesFor = (invite: Invite, people: string[]): FormValues => ({
  name: invite.name,
  people: people.length > 0 ? people : [''],
  attendsChurch: invite.attendsChurch,
  attendsDinner: invite.attendsDinner,
  rsvp: invite.rsvp,
  dietary: invite.dietary,
  dietaryOther: invite.dietaryOther ?? '',
  showOther: invite.dietaryOther !== null,
  notes: invite.notes ?? '',
})

/** With no one listed, the invite is one person: its own name. */
export const toInviteDraft = (values: FormValues): InviteDraft => {
  const people = values.people.map((person) => person.trim()).filter(Boolean)
  return {
    name: values.name,
    attendsChurch: values.attendsChurch,
    attendsDinner: values.attendsDinner,
    rsvp: values.rsvp,
    dietary: values.dietary,
    dietaryOther: values.showOther ? values.dietaryOther : null,
    notes: values.notes,
    guestNames: people.length > 0 ? people : [values.name],
  }
}

type GuestFormProps = { invite: Invite | null; people: string[] }

const GuestForm = ({ invite, people }: GuestFormProps) => {
  const id = useId()
  const router = useRouter()
  const { run } = useWeddingStore()
  const [values, setValues] = useState(() => (invite ? valuesFor(invite, people) : NEW_GUEST))
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false)
  const set = (changes: Partial<FormValues>) => setValues({ ...values, ...changes })
  const setPerson = (index: number, name: string) =>
    set({ people: values.people.map((person, at) => (at === index ? name : person)) })
  const toggleNeed = (need: DietaryNeed) =>
    set({
      dietary: values.dietary.includes(need)
        ? values.dietary.filter((each) => each !== need)
        : [...values.dietary, need],
    })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const draft = toInviteDraft(values)
    const parsed = inviteDraftSchema.safeParse(draft)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the form.')
    setError(null)
    setIsSaving(true)
    const saved = await run(
      (app) => app.saveInvite({ id: invite?.id ?? null, draft }),
      invite ? 'Guest saved' : 'Guest added',
    )
    setIsSaving(false)
    if (saved) router.push(BACK)
  }

  const remove = async () => {
    if (!invite) return
    const removed = await run((app) => app.deleteInvite(invite.id), `${invite.name} removed`)
    if (removed) router.push(BACK)
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <div className="flex flex-col px-6 pt-2">
        <label htmlFor={`${id}-name`} className={LABEL}>
          Name
        </label>
        <Input
          id={`${id}-name`}
          value={values.name}
          maxLength={NAME_MAX_LENGTH}
          placeholder="Guest or couple’s name"
          autoComplete="off"
          onChange={(event) => set({ name: event.target.value })}
          className="rounded-xl bg-card"
        />

        <fieldset className="flex flex-col">
          <legend className={LABEL}>Who’s coming</legend>
          <ul className="flex flex-col gap-2">
            {values.people.map((person, index) => (
              <li key={index} className="flex items-center gap-2">
                <Input
                  aria-label={`Person ${index + 1}`}
                  value={person}
                  maxLength={NAME_MAX_LENGTH}
                  placeholder={index === 0 ? values.name.trim() || 'Their name' : 'Their name'}
                  autoComplete="off"
                  onChange={(event) => setPerson(index, event.target.value)}
                  className="rounded-xl bg-card"
                />
                {values.people.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove person ${index + 1}`}
                    onClick={() => set({ people: values.people.filter((_, at) => at !== index) })}
                  >
                    <XIcon aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => set({ people: [...values.people, ''] })}
            className="mt-1 h-11 self-start text-sm font-semibold text-(--wedding-link)"
          >
            + Add person
          </button>
          <p className="text-xs text-muted-foreground">
            For a couple or family, list each person so each gets a seat.
          </p>
        </fieldset>

        <WeddingChoiceGroup label="Coming to" hint="Leave both off if you’re not inviting them.">
          <WeddingChoice
            pressed={values.attendsChurch}
            onClick={() => set({ attendsChurch: !values.attendsChurch })}
          >
            Church
          </WeddingChoice>
          <WeddingChoice
            pressed={values.attendsDinner}
            onClick={() => set({ attendsDinner: !values.attendsDinner })}
          >
            Dinner
          </WeddingChoice>
        </WeddingChoiceGroup>

        <WeddingChoiceGroup label="RSVP">
          {RSVP_ORDER.map((rsvp) => (
            <WeddingChoice
              key={rsvp}
              pressed={values.rsvp === rsvp}
              tone={rsvp === 'no' ? 'earth' : 'sage'}
              onClick={() => set({ rsvp })}
            >
              {RSVP_LABELS[rsvp]}
            </WeddingChoice>
          ))}
        </WeddingChoiceGroup>

        <WeddingChoiceGroup label="Dietary needs">
          {DIETARY_NEEDS.map((need) => (
            <WeddingChoice
              key={need}
              size="chip"
              pressed={values.dietary.includes(need)}
              onClick={() => toggleNeed(need)}
            >
              {DIETARY_LABELS[need]}
            </WeddingChoice>
          ))}
          <WeddingChoice
            size="chip"
            pressed={values.showOther}
            onClick={() => set({ showOther: !values.showOther })}
          >
            + Other
          </WeddingChoice>
        </WeddingChoiceGroup>
        {values.showOther && (
          <Input
            aria-label="Other dietary need"
            value={values.dietaryOther}
            maxLength={NAME_MAX_LENGTH}
            placeholder="Like no shellfish"
            onChange={(event) => set({ dietaryOther: event.target.value })}
            className="mt-2 rounded-xl bg-card"
          />
        )}

        <label htmlFor={`${id}-notes`} className={LABEL}>
          Notes (optional)
        </label>
        <Input
          id={`${id}-notes`}
          value={values.notes}
          maxLength={NOTES_MAX_LENGTH}
          placeholder="Phone number, plus-one, anything else"
          onChange={(event) => set({ notes: event.target.value })}
          className="rounded-xl bg-card"
        />

        {invite &&
          (isConfirmingRemove ? (
            <div role="alert" className="mt-6 flex flex-col gap-2 rounded-xl border p-3">
              <p className="text-sm">
                {`Take ${invite.name} off the list? Anyone seated loses their seat.`}
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="destructive" onClick={() => void remove()}>
                  Remove
                </Button>
                <Button type="button" variant="ghost" onClick={() => setIsConfirmingRemove(false)}>
                  Keep
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsConfirmingRemove(true)}
              className="mt-6 h-11 self-start text-sm font-semibold text-destructive"
            >
              Remove from the list
            </button>
          ))}
      </div>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] mt-auto border-t bg-card px-6 pt-3 pb-4">
        {error && (
          <p role="alert" className="mb-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="block" disabled={isSaving} className="h-13 rounded-full">
          Save guest
        </Button>
        <Link
          href={BACK}
          className="mt-1 flex h-11 items-center justify-center text-sm font-medium text-muted-foreground"
        >
          Cancel
        </Link>
      </div>
    </form>
  )
}

/** Add a guest, couple or family, or change one: `inviteId` null adds. */
export const WeddingGuestFormScreen = ({ inviteId }: { inviteId: string | null }) => {
  const { data } = useWeddingStore()
  const invite = inviteId ? (data.invites.find((each) => each.id === inviteId) ?? null) : null
  const people = invite ? guestsOf(invite.id, data.guests).map((guest) => guest.name) : []
  return (
    <main className="flex flex-1 flex-col">
      <header className="flex items-center gap-1 px-3 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-1">
        <Link
          href={BACK}
          aria-label="Back"
          className="flex size-11 shrink-0 items-center justify-center rounded-full"
        >
          <ChevronLeftIcon aria-hidden className="size-6" />
        </Link>
        <div className="min-w-0">
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Guest list</p>
          <h1 className="wedding-display truncate text-4xl leading-tight font-medium">
            {inviteId ? (invite?.name ?? 'Guest') : 'Add guest'}
          </h1>
        </div>
      </header>
      {inviteId && !invite ? (
        <EmptyState
          title="That guest is not on the list"
          message="They may have been removed."
          action={
            <Link href={BACK} className="text-sm font-semibold text-(--wedding-link) underline">
              Back to the guest list
            </Link>
          }
        />
      ) : (
        <GuestForm key={invite?.id ?? 'new'} invite={invite} people={people} />
      )}
    </main>
  )
}

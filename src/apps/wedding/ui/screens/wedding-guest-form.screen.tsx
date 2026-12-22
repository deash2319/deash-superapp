'use client'

import { XIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import {
  DIETARY_LABELS,
  DIETARY_NEEDS,
  NAME_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  type DietaryNeed,
} from '../../domain/wedding.constants'
import {
  guestsOf,
  inviteDraftSchema,
  type Guest,
  type Invite,
  type InviteDraft,
  type PersonDraft,
} from '../../domain/wedding-invite.entity'
import { WeddingChoice, WeddingChoiceGroup } from '../components/wedding-choice.component'
import { WeddingPersonAnswers } from '../components/wedding-person-answers.component'
import {
  FIELD_INPUT,
  FIELD_LABEL,
  WeddingBackHeader,
  WeddingFormFooter,
  WeddingMissing,
  WeddingRemove,
} from '../components/wedding-form-parts.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

const BACK = '/wedding/guests'

type FormValues = {
  name: string
  people: PersonDraft[]
  dietary: DietaryNeed[]
  dietaryOther: string
  showOther: boolean
  notes: string
}

const NEW_PERSON: PersonDraft = {
  name: '',
  attendsChurch: true,
  attendsDinner: true,
  churchRsvp: 'waiting',
  dinnerRsvp: 'waiting',
}

const NEW_GUEST: FormValues = {
  name: '',
  people: [NEW_PERSON],
  dietary: [],
  dietaryOther: '',
  showOther: false,
  notes: '',
}

/** The group's dietary needs in the planner are the first person's (one set for the group). */
const valuesFor = (invite: Invite, people: Guest[]): FormValues => ({
  name: invite.name,
  people:
    people.length > 0
      ? people.map(({ name, attendsChurch, attendsDinner, churchRsvp, dinnerRsvp }) => ({
          name,
          attendsChurch,
          attendsDinner,
          churchRsvp,
          dinnerRsvp,
        }))
      : [NEW_PERSON],
  dietary: people[0]?.dietary ?? [],
  dietaryOther: people[0]?.dietaryOther ?? '',
  showOther: (people[0]?.dietaryOther ?? null) !== null,
  notes: invite.notes ?? '',
})

/** With no one named, the group is one person: its own name. */
export const toInviteDraft = (values: FormValues): InviteDraft => {
  const named = values.people
    .map((person) => ({ ...person, name: person.name.trim() }))
    .filter((person) => person.name)
  const first = values.people[0] ?? NEW_PERSON
  return {
    name: values.name,
    dietary: values.dietary,
    dietaryOther: values.showOther ? values.dietaryOther : null,
    notes: values.notes,
    people: named.length > 0 ? named : [{ ...first, name: values.name }],
  }
}

type GuestFormProps = { invite: Invite | null; people: Guest[] }

const GuestForm = ({ invite, people }: GuestFormProps) => {
  const id = useId()
  const router = useRouter()
  const { run } = useWeddingStore()
  const [values, setValues] = useState(() => (invite ? valuesFor(invite, people) : NEW_GUEST))
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false)
  const set = (changes: Partial<FormValues>) => setValues({ ...values, ...changes })
  const setPerson = (index: number, changes: Partial<PersonDraft>) =>
    set({
      people: values.people.map((person, at) =>
        at === index ? { ...person, ...changes } : person,
      ),
    })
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
        <label htmlFor={`${id}-name`} className={FIELD_LABEL}>
          Name
        </label>
        <Input
          id={`${id}-name`}
          value={values.name}
          maxLength={NAME_MAX_LENGTH}
          placeholder="Guest or couple’s name"
          autoComplete="off"
          onChange={(event) => set({ name: event.target.value })}
          className={FIELD_INPUT}
        />

        <fieldset className="flex flex-col">
          <legend className={FIELD_LABEL}>Who’s invited</legend>
          <ul className="flex flex-col gap-4">
            {values.people.map((person, index) => (
              <li key={index} className="flex flex-col gap-2 rounded-xl border border-input p-3">
                <div className="flex items-center gap-2">
                  <Input
                    aria-label={`Person ${index + 1}`}
                    value={person.name}
                    maxLength={NAME_MAX_LENGTH}
                    placeholder={index === 0 ? values.name.trim() || 'Their name' : 'Their name'}
                    autoComplete="off"
                    onChange={(event) => setPerson(index, { name: event.target.value })}
                    className={FIELD_INPUT}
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
                </div>
                <WeddingPersonAnswers
                  label={person.name.trim() || `Person ${index + 1}`}
                  person={person}
                  checkBack={{
                    church: people[index]?.churchCheckBackOn ?? null,
                    dinner: people[index]?.dinnerCheckBackOn ?? null,
                  }}
                  onChange={(changes) => setPerson(index, changes)}
                />
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => set({ people: [...values.people, NEW_PERSON] })}
            className="mt-1 h-11 self-start text-sm font-semibold text-(--wedding-link)"
          >
            + Add person
          </button>
          <p className="text-xs text-muted-foreground">
            For a couple or family, list each person so each gets a seat. Leave Church and Dinner
            both off if you’re not inviting them.
          </p>
        </fieldset>

        <WeddingChoiceGroup label="Dietary needs" hint="For everyone in this group, for now.">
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
            className={`mt-2 ${FIELD_INPUT}`}
          />
        )}

        <label htmlFor={`${id}-notes`} className={FIELD_LABEL}>
          Notes (optional)
        </label>
        <Input
          id={`${id}-notes`}
          value={values.notes}
          maxLength={NOTES_MAX_LENGTH}
          placeholder="Phone number, plus-one, anything else"
          onChange={(event) => set({ notes: event.target.value })}
          className={FIELD_INPUT}
        />

        {invite && (
          <WeddingRemove
            label="Remove from the list"
            question={`Take ${invite.name} off the list? Anyone seated loses their seat.`}
            isConfirming={isConfirmingRemove}
            onAsk={() => setIsConfirmingRemove(true)}
            onKeep={() => setIsConfirmingRemove(false)}
            onRemove={() => void remove()}
          />
        )}
      </div>

      <WeddingFormFooter
        saveLabel="Save guest"
        cancelHref={BACK}
        error={error}
        isSaving={isSaving}
      />
    </form>
  )
}

/** Add a guest, couple or family, or change one: `inviteId` null adds. */
export const WeddingGuestFormScreen = ({ inviteId }: { inviteId: string | null }) => {
  const { data } = useWeddingStore()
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
        <GuestForm key={invite?.id ?? 'new'} invite={invite} people={people} />
      )}
    </main>
  )
}

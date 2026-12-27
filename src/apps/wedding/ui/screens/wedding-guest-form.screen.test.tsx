import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingStore } from '../components/wedding-store.component'
import { toInviteDraft, WeddingGuestFormScreen } from './wedding-guest-form.screen'

const router = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

/** Lists every group with its people, so a test can see what was saved. */
const Saved = () => {
  const { data } = useWeddingStore()
  return (
    <ul aria-label="Saved">
      {data.invites.map((invite) => {
        const people = data.guests
          .filter((guest) => guest.inviteId === invite.id)
          .sort((a, b) => a.position - b.position)
        const parts = people
          .map(
            (guest) =>
              `${guest.name} ${guest.churchRsvp}/${guest.dinnerRsvp} ${guest.attendsChurch ? 'C' : ''}${guest.attendsDinner ? 'D' : ''}`,
          )
          .join(', ')
        return (
          <li key={invite.id}>
            {`${invite.name}: ${parts} · ${people[0]?.dietary.join('+') ?? ''} ${people[0]?.dietaryOther ?? ''}`}
          </li>
        )
      })}
    </ul>
  )
}

const renderForm = async (inviteId: string | null) => {
  render(
    <WeddingStore start="sample">
      <WeddingGuestFormScreen inviteId={inviteId} />
      <Saved />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { level: 1 })
}

const saved = () => within(screen.getByRole('list', { name: 'Saved' }))
const personGroup = (name: string, event: 'church' | 'dinner') =>
  within(screen.getByRole('group', { name: `${name}, ${event}` }))

describe('adding a guest', () => {
  it('starts as in the design: both parts on, waiting, no dietary needs', async () => {
    expect(await renderForm(null)).toHaveTextContent('Add guest')
    expect(screen.getByLabelText('Name')).toHaveAttribute('placeholder', 'Guest or couple’s name')
    const church = personGroup('Person 1', 'church')
    const dinner = personGroup('Person 1', 'dinner')
    expect(church.getByRole('button', { name: 'Church' })).toHaveAttribute('aria-pressed', 'true')
    expect(church.getByRole('button', { name: 'Waiting' })).toHaveAttribute('aria-pressed', 'true')
    expect(dinner.getByRole('button', { name: 'Dinner' })).toHaveAttribute('aria-pressed', 'true')
    expect(dinner.getByRole('button', { name: 'Waiting' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/Leave Church and Dinner both off/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/wedding/guests')
    expect(screen.queryByRole('button', { name: 'Remove from the list' })).not.toBeInTheDocument()
  })

  it('adds one person under the name when no one else is listed', async () => {
    await renderForm(null)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Zara' } })
    fireEvent.click(personGroup('Person 1', 'dinner').getByRole('button', { name: 'Yes' }))
    fireEvent.click(personGroup('Person 1', 'church').getByRole('button', { name: 'Church' }))
    fireEvent.click(screen.getByRole('button', { name: 'Halal' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save guest' }))
    expect(await saved().findByText('Zara: Zara waiting/yes D · halal')).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Guest added')
    expect(router.push).toHaveBeenCalledWith('/wedding/guests')
  })

  it('guest form saves church and dinner per person', async () => {
    await renderForm(null)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'The Wong family' } })
    fireEvent.change(screen.getByLabelText('Person 1'), { target: { value: 'Ivy Wong' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Add person' }))
    fireEvent.change(screen.getByLabelText('Person 2'), { target: { value: 'Max Wong' } })
    fireEvent.click(personGroup('Max Wong', 'dinner').getByRole('button', { name: 'Dinner' }))
    fireEvent.click(personGroup('Ivy Wong', 'church').getByRole('button', { name: 'Yes' }))
    fireEvent.click(personGroup('Ivy Wong', 'dinner').getByRole('button', { name: 'Maybe' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save guest' }))
    expect(await saved().findByText(/^The Wong family/)).toHaveTextContent(
      'The Wong family: Ivy Wong yes/maybe CD, Max Wong waiting/waiting C',
    )
  })

  it('adds a family with each person, and an other dietary need', async () => {
    await renderForm(null)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'The Wong family' } })
    fireEvent.change(screen.getByLabelText('Person 1'), { target: { value: 'Ivy Wong' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Add person' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Add person' }))
    fireEvent.change(screen.getByLabelText('Person 2'), { target: { value: 'Max Wong' } })
    fireEvent.click(screen.getByRole('button', { name: 'Remove person 3' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Other' }))
    fireEvent.change(screen.getByLabelText('Other dietary need'), {
      target: { value: 'No shellfish' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save guest' }))
    expect(await saved().findByText(/^The Wong family/)).toHaveTextContent(
      'The Wong family: Ivy Wong waiting/waiting CD, Max Wong waiting/waiting CD · No shellfish',
    )
  })

  it('asks for a name before saving', async () => {
    await renderForm(null)
    fireEvent.click(screen.getByRole('button', { name: 'Save guest' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Add a name.')
    expect(router.push).not.toHaveBeenCalled()
  })
})

describe('changing a guest', () => {
  it('fills in the group and its people', async () => {
    expect(await renderForm('invite-4')).toHaveTextContent('Priya & Sam')
    expect(screen.getByLabelText('Name')).toHaveValue('Priya & Sam')
    expect(screen.getByLabelText('Person 1')).toHaveValue('Priya')
    expect(screen.getByLabelText('Person 2')).toHaveValue('Sam')
    expect(screen.getByRole('button', { name: 'Vegetarian' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('saves changes', async () => {
    await renderForm('invite-4')
    fireEvent.click(personGroup('Sam', 'dinner').getByRole('button', { name: 'No' }))
    fireEvent.change(screen.getByLabelText('Person 2'), { target: { value: 'Samuel' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save guest' }))
    expect(
      await saved().findByText('Priya & Sam: Priya yes/yes CD, Samuel yes/no CD · vegetarian'),
    ).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Guest saved')
  })

  it('takes them off the list after asking', async () => {
    await renderForm('invite-5')
    fireEvent.click(screen.getByRole('button', { name: 'Remove from the list' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Take Jun off the list?')
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove from the list' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Jun removed'))
    expect(saved().queryByText(/^Jun:/)).not.toBeInTheDocument()
    expect(router.push).toHaveBeenCalledWith('/wedding/guests')
  })

  it('says so when the guest is gone', async () => {
    await renderForm('no-such-invite')
    expect(screen.getByText('That guest is not on the list')).toBeInTheDocument()
  })
})

describe('what the form sends', () => {
  const values = {
    name: 'Ana & Ben',
    people: ['ana', 'ben'].map((id) => ({
      id,
      name: id,
      attendsChurch: true,
      attendsDinner: true,
      churchRsvp: 'waiting' as const,
      dinnerRsvp: 'waiting' as const,
    })),
    dietary: [],
    dietaryOther: 'Shellfish',
    showOther: false,
    notes: '',
  }
  const [ana, ben] = values.people as [(typeof values.people)[0], (typeof values.people)[0]]

  it('is one person under the group’s name when no one is named', () => {
    const blank = { ...ana, id: null, name: '  ' }
    expect(
      toInviteDraft(
        { ...values, name: 'Ana', people: [{ ...blank, attendsChurch: false }, blank] },
        { ...values, name: '', people: [blank] },
      ),
    ).toMatchObject({
      people: [
        {
          id: null,
          name: 'Ana',
          attendsChurch: false,
          attendsDinner: true,
          dinnerRsvp: 'waiting',
        },
      ],
      removedIds: [],
      dietaryOther: null,
    })
  })

  it('is only the answers changed on this form', () => {
    const { people } = toInviteDraft(
      { ...values, people: [ana, { ...ben, dinnerRsvp: 'no' as never }] },
      values,
    )
    expect(people).toEqual([
      { id: 'ana', name: 'ana', attendsChurch: true, attendsDinner: true },
      { id: 'ben', name: 'ben', attendsChurch: true, attendsDinner: true, dinnerRsvp: 'no' },
    ])
  })

  it('names who was taken off, so the others stay themselves', () => {
    expect(toInviteDraft({ ...values, people: [ben] }, values)).toMatchObject({
      people: [{ id: 'ben' }],
      removedIds: ['ana'],
    })
  })
})

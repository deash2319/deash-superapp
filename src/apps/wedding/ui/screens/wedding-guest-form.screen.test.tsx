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

/** Lists every invite with its people, so a test can see what was saved. */
const Saved = () => {
  const { data } = useWeddingStore()
  return (
    <ul aria-label="Saved">
      {data.invites.map((invite) => (
        <li key={invite.id}>
          {`${invite.name}: ${data.guests
            .filter((guest) => guest.inviteId === invite.id)
            .map((guest) => guest.name)
            .join(
              ', ',
            )} · ${invite.rsvp} · ${invite.attendsChurch ? 'C' : ''}${invite.attendsDinner ? 'D' : ''} · ${invite.dietary.join('+')} ${invite.dietaryOther ?? ''}`}
        </li>
      ))}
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

describe('adding a guest', () => {
  it('starts as in the design: both parts on, waiting, no dietary needs', async () => {
    expect(await renderForm(null)).toHaveTextContent('Add guest')
    expect(screen.getByLabelText('Name')).toHaveAttribute('placeholder', 'Guest or couple’s name')
    expect(screen.getByRole('button', { name: 'Church' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Dinner' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Waiting' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Leave both off if you’re not inviting them.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/wedding/guests')
    expect(screen.queryByRole('button', { name: 'Remove from the list' })).not.toBeInTheDocument()
  })

  it('adds one person under the name when no one else is listed', async () => {
    await renderForm(null)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Zara' } })
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
    fireEvent.click(screen.getByRole('button', { name: 'Church' }))
    fireEvent.click(screen.getByRole('button', { name: 'Halal' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save guest' }))
    expect(await saved().findByText('Zara: Zara · yes · D · halal')).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Guest added')
    expect(router.push).toHaveBeenCalledWith('/wedding/guests')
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
      'The Wong family: Ivy Wong, Max Wong · waiting · CD · No shellfish',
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
  it('fills in the invite and its people', async () => {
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
    fireEvent.change(screen.getByLabelText('Person 2'), { target: { value: 'Samuel' } })
    fireEvent.click(screen.getByRole('button', { name: 'No' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save guest' }))
    expect(
      await saved().findByText('Priya & Sam: Priya, Samuel · no · CD · vegetarian'),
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

it('turns the form into what the use case saves', () => {
  expect(
    toInviteDraft({
      name: 'Ana',
      people: ['  ', ''],
      attendsChurch: false,
      attendsDinner: true,
      rsvp: 'yes',
      dietary: [],
      dietaryOther: 'Shellfish',
      showOther: false,
      notes: '',
    }),
  ).toMatchObject({ guestNames: ['Ana'], dietaryOther: null })
})

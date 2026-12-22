import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { createMockWeddingContainer } from '../../server/wedding.container'
import {
  useWeddingStore,
  WeddingStoreContext,
  type WeddingRun,
} from '../hooks/use-wedding-store.hook'
import { WeddingGuestFormScreen } from '../screens/wedding-guest-form.screen'
import { WeddingGuestsScreen } from '../screens/wedding-guests.screen'
import { changesFor } from './wedding-guests-desktop.component'
import { WeddingStore } from './wedding-store.component'

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.mocked(toast).mockClear()
  router.push.mockClear()
  router.replace.mockClear()
  stubDesktopWindow()
})
afterEach(() => vi.unstubAllGlobals())

/** Shows Tom's dinner answer and table, as the data holds them. */
const TomProbe = () => {
  const { data } = useWeddingStore()
  const tom = data.guests.find((guest) => guest.name === 'Tom')
  return (
    <p data-testid="tom">{`${tom?.attendsDinner ? tom.dinnerRsvp : 'off'} ${tom?.tableId ?? 'none'}`}</p>
  )
}

const renderList = async (ui = <WeddingGuestsScreen />) => {
  render(
    <WeddingStore start="sample">
      {ui}
      <TomProbe />
    </WeddingStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Guest list' })
}

const select = (name: string) => screen.getByRole('combobox', { name })

describe('changesFor', () => {
  it('switches the event off for Not invited, and on with the answer otherwise', () => {
    expect(changesFor('dinner', 'not-invited')).toEqual({ attendsDinner: false })
    expect(changesFor('church', 'maybe')).toEqual({ attendsChurch: true, churchRsvp: 'maybe' })
  })
})

describe('WeddingGuestsDesktop', () => {
  it('shows one row per person with Church and Dinner to change straight from the table', async () => {
    await renderList()
    expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Group',
      'Person',
      'Church',
      'Dinner',
      'Dietary needs',
    ])
    expect(select('Jun, church')).toHaveValue('not-invited')
    expect(select('Mei, dinner')).toHaveValue('maybe')
    // Mei's maybe shows its check-back month under both her answers.
    expect(screen.getAllByText('Check back in April 2030')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Mei & Tom' })).toBeInTheDocument()
  })

  it("changing an answer in the table saves only that person's answer", async () => {
    await renderList()
    fireEvent.change(select('Tom, church'), { target: { value: 'yes' } })
    expect(select('Tom, church')).toHaveValue('yes')
    await vi.waitFor(() => expect(select('Tom, church')).not.toBeDisabled())
    expect(select('Mei, church')).toHaveValue('maybe')
    expect(select('Tom, dinner')).toHaveValue('waiting')
  })

  it('two quick changes in one group both stick', async () => {
    await renderList()
    fireEvent.change(select('Mei, church'), { target: { value: 'yes' } })
    // The group waits while it saves, so the second change can't undo the first.
    expect(select('Tom, dinner')).toBeDisabled()
    await vi.waitFor(() => expect(select('Tom, dinner')).not.toBeDisabled())
    fireEvent.change(select('Tom, dinner'), { target: { value: 'no' } })
    await vi.waitFor(() => expect(select('Tom, dinner')).not.toBeDisabled())

    expect(select('Mei, church')).toHaveValue('yes')
    expect(select('Tom, dinner')).toHaveValue('no')
  })

  it('Not invited takes them off dinner and frees their seat', async () => {
    await renderList()
    expect(screen.getByTestId('tom')).toHaveTextContent('waiting table-2')
    fireEvent.change(select('Tom, dinner'), { target: { value: 'not-invited' } })
    await vi.waitFor(() => expect(screen.getByTestId('tom')).toHaveTextContent('off none'))
    expect(select('Tom, dinner')).toHaveValue('not-invited')
  })

  it('picking a group opens its form and keeps the filter', async () => {
    await renderList()
    fireEvent.click(screen.getByRole('button', { name: /^Dinner \d+$/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Mei & Tom' }))

    const form = screen.getByRole('region', { name: 'Mei & Tom' })
    expect(within(form).getByRole('heading', { name: 'Mei & Tom' })).toHaveFocus()
    expect(within(form).getByLabelText('Notes (optional)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Dinner \d+$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('region', { name: 'Mei & Tom' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mei & Tom' })).toHaveFocus()
    expect(router.push).not.toHaveBeenCalled()
  })

  it('saving the form closes the panel and updates the row', async () => {
    await renderList()
    fireEvent.click(screen.getByRole('button', { name: '+ Add guest' }))
    const form = screen.getByRole('region', { name: 'Add guest' })
    fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'Zoey' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Save guest' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Guest added'))
    expect(screen.queryByRole('region', { name: 'Add guest' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Zoey' })).toBeInTheDocument()
  })

  it('picking another row with unsaved changes asks first', async () => {
    await renderList()
    fireEvent.click(screen.getByRole('button', { name: 'Mei & Tom' }))
    const form = screen.getByRole('region', { name: 'Mei & Tom' })
    fireEvent.change(within(form).getByLabelText('Notes (optional)'), {
      target: { value: 'Plus-one' },
    })
    // Their answers in the table wait while the form holds typing.
    expect(select('Mei, church')).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Kai' }))
    const question = within(form).getByRole('alertdialog', { name: 'Unsaved changes' })
    expect(question).toHaveTextContent('You have unsaved changes to Mei & Tom.')
    fireEvent.click(within(question).getByRole('button', { name: 'Keep editing' }))
    expect(within(form).getByLabelText('Notes (optional)')).toHaveValue('Plus-one')

    fireEvent.click(screen.getByRole('button', { name: 'Kai' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(screen.getByRole('region', { name: 'Kai' })).toBeInTheDocument()
    expect(select('Mei, church')).not.toBeDisabled()
  })

  it('/wedding/guests/<id> opens the list with that group open', async () => {
    await renderList(<WeddingGuestFormScreen inviteId="invite-6" />)
    expect(screen.getByRole('region', { name: 'Mei & Tom' })).toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(router.replace).toHaveBeenCalledWith('/wedding/guests')
  })

  it('an address for a group that is gone says so in the panel', async () => {
    await renderList(<WeddingGuestFormScreen inviteId="invite-gone" />)
    expect(screen.getByText('That guest is not on the list')).toBeInTheDocument()
  })
})

describe('a refused save', () => {
  it('a refused save puts the old answer back', async () => {
    const data = await createMockWeddingContainer('sample', new Date()).getOverview()
    const answer: { resolve: (worked: boolean) => void } = { resolve: () => {} }
    const run = vi.fn(
      () => new Promise<boolean>((resolve) => Object.assign(answer, { resolve })),
    ) as unknown as WeddingRun
    render(
      <WeddingStoreContext.Provider value={{ data, today: '2030-01-15', run, restart: null }}>
        <WeddingGuestsScreen />
      </WeddingStoreContext.Provider>,
    )
    fireEvent.change(select('Kai, dinner'), { target: { value: 'yes' } })
    expect(select('Kai, dinner')).toHaveValue('yes')
    expect(select('Kai, dinner')).toBeDisabled()

    await act(async () => answer.resolve(false))
    expect(select('Kai, dinner')).toHaveValue('waiting')
    expect(select('Kai, dinner')).not.toBeDisabled()
  })
})

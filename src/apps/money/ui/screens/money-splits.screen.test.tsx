import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { MoneyStore } from '../components/money-store.component'
import { createMockMoneyContainer } from '../../server/money.container'
import { MoneySplitsScreen } from './money-splits.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

/** The sample household with these stops, as what you cover. */
const renderSplits = async (percents?: number[], hasPartner = true) => {
  const app = createMockMoneyContainer('sample', today)
  if (percents) {
    const { splitPresets } = await app.getOverview({ month: '2026-12', today })
    const keep = splitPresets.filter(({ percent }) => percents.includes(percent))
    for (const percent of percents.filter((each) => !keep.some((stop) => stop.percent === each))) {
      await app.saveSplitPreset({ id: null, personId: 'mock-me', percent })
    }
    for (const { id } of splitPresets.filter((stop) => !keep.includes(stop))) {
      await app.deleteSplitPreset(id)
    }
  }
  render(
    <MoneyStore
      start="sample"
      today={today}
      actions={{
        ...app,
        getOverview: async ({ month }) => {
          const overview = await app.getOverview({ month, today })
          const people = {
            ...overview.people,
            partner: hasPartner ? overview.people.partner : null,
          }
          return { ...overview, people }
        },
      }}
    >
      <MoneySplitsScreen />
    </MoneyStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Splits' })
}

const rows = () =>
  within(screen.getByRole('list', { name: 'Splits' }))
    .getAllByRole('button')
    .map(({ textContent }) => textContent)

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})

describe('MoneySplitsScreen', () => {
  it('lists the stops from my side', async () => {
    await renderSplits()
    expect(rows()).toEqual([
      'Ash covers it all',
      'You 35 / Ash 65',
      '50/50 starts here',
      'You 65 / Ash 35',
      'You cover it all',
    ])
    expect(screen.getByRole('link', { name: 'Back to Settings' })).toBeInTheDocument()
  })

  it('says a saved bill never changes', async () => {
    await renderSplits()
    expect(screen.getByText(/Changing one never changes a saved bill/)).toBeInTheDocument()
  })

  it('typing 80 for me fills in 20 for the other, and adds 80/20 in its place in the order', async () => {
    const user = userEvent.setup()
    await renderSplits()
    await user.click(screen.getByRole('button', { name: 'Add a split' }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Add a split' }))
    await user.type(sheet.getByLabelText('You cover (%)'), '80')
    expect(sheet.getByLabelText('Ash covers (%)')).toHaveValue('20')
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(rows().slice(3)).toEqual(['You 65 / Ash 35', 'You 80 / Ash 20', 'You cover it all'])
  })

  it('a repeat says "You already have that split."', async () => {
    const user = userEvent.setup()
    await renderSplits()
    await user.click(screen.getByRole('button', { name: 'Add a split' }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Add a split' }))
    await user.type(sheet.getByLabelText('You cover (%)'), '65')
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(sheet.getByRole('alert')).toHaveTextContent('You already have that split.')
    await user.clear(sheet.getByLabelText('You cover (%)'))
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(sheet.getByRole('alert')).toHaveTextContent('Each percentage has to be from 0 to 100.')
  })

  it('changes a stop', async () => {
    const user = userEvent.setup()
    await renderSplits()
    await user.click(screen.getByRole('button', { name: 'You 35 / Ash 65' }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Change this split' }))
    const mine = sheet.getByLabelText('You cover (%)')
    expect(mine).toHaveValue('35')
    await user.clear(mine)
    await user.type(mine, '40')
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('button', { name: 'You 40 / Ash 60' })).toBeInTheDocument()
    expect(rows()).toHaveLength(5)
  })

  it('removes a stop, with Undo', async () => {
    const user = userEvent.setup()
    await renderSplits()
    await user.click(screen.getByRole('button', { name: 'You 35 / Ash 65' }))
    await user.click(await screen.findByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(rows()).toHaveLength(4))
    const [message, options] = vi.mocked(toast).mock.calls.at(-1) ?? []
    expect(message).toBe('Removed You 35 / Ash 65')
    const { action } = options as unknown as { action: { onClick: () => void } }
    action.onClick()
    await waitFor(() => expect(rows()).toHaveLength(5))
  })

  it('the seventh stop hides Add a split', async () => {
    await renderSplits([0, 20, 35, 50, 65, 80, 100])
    expect(rows()).toHaveLength(7)
    expect(screen.queryByRole('button', { name: 'Add a split' })).not.toBeInTheDocument()
  })

  it('with two left there is no Remove', async () => {
    const user = userEvent.setup()
    await renderSplits([50, 65])
    await user.click(screen.getByRole('button', { name: 'You 65 / Ash 35' }))
    await screen.findByRole('dialog', { name: 'Change this split' })
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
  })

  it('waits for the other person to join', async () => {
    await renderSplits(undefined, false)
    expect(screen.getByText(/Once your partner joins/)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Splits' })).not.toBeInTheDocument()
  })
})

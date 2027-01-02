import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockMoneyContainer, type MoneyServerActions } from '../../server/money.container'
import { emptyScanForm, withReceipt, type ScanForm } from '../../domain/money-scan-form.entity'
import { MoneyScanFlow } from './money-scan-flow.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 12, 12)
let next = 0
const receipt = withReceipt(
  emptyScanForm({
    meId: 'mock-me',
    present: ['mock-me', 'mock-partner'],
    spentOn: '2026-12-12',
  }),
  {
    description: 'Steamboat House',
    servicePercent: 10,
    gstPercent: 9,
    lines: [
      { name: 'Steamboat set', amountCents: 4800 },
      { name: 'Beer', amountCents: 1200 },
    ],
  },
  () => `i${(next += 1)}`,
)

const renderFlow = async (
  initial: ScanForm = receipt,
  change: Partial<MoneyServerActions> = {},
) => {
  const app = createMockMoneyContainer('sample', today)
  const saveScan = vi.spyOn(app, 'saveScan')
  const [onSaved, onRefused, onBack] = [vi.fn(), vi.fn(), vi.fn()]
  const getOverview = ({ month }: { month: string }) => app.getOverview({ month, today })
  render(
    <MoneyStore start="sample" today={today} actions={{ ...app, getOverview, ...change }}>
      <MoneyScanFlow
        id="scan"
        initial={initial}
        seen={null}
        back={{ label: 'the camera', onPress: onBack }}
        onSaved={onSaved}
        onRefused={onRefused}
      />
    </MoneyStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'New receipt' })
  return { onBack, onRefused, onSaved, saveScan }
}

const goOn = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Next: who had what' }))

beforeEach(() => vi.stubGlobal('scrollTo', vi.fn()))

describe('MoneyScanFlow', () => {
  it('goes from who was there to who had what, and saves it with a new friend', async () => {
    const user = userEvent.setup()
    const { onSaved, saveScan } = await renderFlow()
    const there = within(screen.getByRole('group', { name: 'Who was there' }))
    await user.click(there.getByRole('button', { name: 'Robin' }))
    await user.click(there.getByRole('button', { name: 'Friend' }))
    await user.type(screen.getByLabelText('Friend’s name'), 'Jun')
    await goOn(user)
    expect(screen.getByRole('alert')).toHaveTextContent('Tap Add to put Jun on the receipt first.')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await goOn(user)

    expect(screen.getByRole('heading', { level: 1, name: 'Who had what' })).toBeInTheDocument()
    const beer = within(screen.getByRole('group', { name: 'Who had Beer' }))
    for (const name of ['You', 'Ash', 'Robin']) {
      await user.click(beer.getByRole('button', { name }))
    }
    expect(screen.getByText('Jun owes you').nextSibling).toHaveTextContent('$28.78')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const sent = saveScan.mock.calls[0]?.[0]
    expect(sent).toMatchObject({
      id: 'scan',
      isNew: true,
      payer: { kind: 'member', id: 'mock-me' },
      newFriends: [{ name: 'Jun' }],
    })
    expect(sent?.items[1]?.had).toEqual([sent?.newFriends[0]?.id])
    expect(onSaved).toHaveBeenCalledWith(
      { expense: expect.anything(), bill: expect.anything() },
      'Steamboat House',
    )
  })

  it('says what is missing before it goes on', async () => {
    const user = userEvent.setup()
    await renderFlow({ ...receipt, description: '' })
    await goOn(user)
    expect(screen.getByRole('alert')).toHaveTextContent('Say where it was.')
    await user.type(screen.getByLabelText('Where'), 'Hawker')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    const there = within(screen.getByRole('group', { name: 'Who was there' }))
    await user.click(there.getByRole('button', { name: 'Ash' }))
    await goOn(user)
    expect(screen.getByRole('alert')).toHaveTextContent('Add who else was there.')
  })

  it('starts reading at the top of each step', async () => {
    const user = userEvent.setup()
    await renderFlow()
    expect(document.body).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Next: who had what' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Who had what' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Back to the items' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it('goes back to the items with everything as it was', async () => {
    const user = userEvent.setup()
    const { onBack } = await renderFlow()
    await goOn(user)
    await user.click(screen.getByRole('button', { name: 'Back to the items' }))
    expect(screen.getByLabelText('Item 2')).toHaveValue('Beer')
    await user.click(screen.getByRole('button', { name: 'Back to the camera' }))
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('tells when the receipt was refused, and keeps it on the screen', async () => {
    const user = userEvent.setup()
    const { onRefused, onSaved } = await renderFlow(receipt, {
      saveScan: async () => ({ ok: false, error: 'changed-meanwhile' }),
    })
    await goOn(user)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onRefused).toHaveBeenCalledWith('changed-meanwhile')
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
})

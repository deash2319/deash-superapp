import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { MoneyCardsStore } from '../components/money-cards-store.component'
import { MoneyStore } from '../components/money-store.component'
import { MoneyCardsScreen } from './money-cards.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

// The sample cards on 10 March 2027: yours has its bill day on the 7th and its fee check on
// 1 March; Ash's has its bill day on the 20th and its fee check a week ahead, on the 17th.
const today = new Date(2027, 2, 10, 12)

const renderScreen = () =>
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyCardsStore>
        <MoneyCardsScreen />
      </MoneyCardsStore>
    </MoneyStore>,
  )

const section = async (name: string) =>
  (await screen.findByRole('heading', { name })).closest('section') as HTMLElement

describe('MoneyCardsScreen', () => {
  it('lists what to check on both cards, oldest first, and whose card each is', async () => {
    renderScreen()
    const toCheck = await section('To check')
    const items = within(toCheck).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining(
        "Check the February bill is paidAsh's Travel Miles · Was due 20 Feb, not done yet",
      ),
      expect.stringContaining(
        'Ask the bank to waive the 2027 annual feeYour Everyday Cashback ·· 4242',
      ),
      expect.stringContaining(
        'Check the March bill is paidYour Everyday Cashback ·· 4242 · Was due 7 Mar',
      ),
    ])
    const comingUp = await section('Coming up')
    expect(within(comingUp).getByText(/waive the 2027 annual fee/)).toBeInTheDocument()
    expect(within(comingUp).getByText(/Ash's Travel Miles · Due 17 Mar/)).toBeInTheDocument()
  })

  it("ticks a check off on Ash's card, and can undo it from the card", async () => {
    const user = userEvent.setup()
    renderScreen()
    const toCheck = await section('To check')
    await user.click(
      within(toCheck).getByRole('button', { name: 'Done: Check the February bill is paid' }),
    )
    expect(toast).toHaveBeenCalledWith('Done')
    await waitFor(() => expect(within(toCheck).getAllByRole('listitem')).toHaveLength(2))

    await user.click(screen.getByRole('button', { name: /Travel Miles/ }))
    const sheet = await screen.findByRole('dialog', { name: "Ash's Travel Miles" })
    expect(within(sheet).getByText(/^Done by You on /)).toBeInTheDocument()
    await user.click(
      within(sheet).getByRole('button', { name: 'Undo: Check the February bill is paid' }),
    )
    expect(toast).toHaveBeenCalledWith('Marked as not done')
  })

  it('says for each card whether it earns on a code', async () => {
    const user = userEvent.setup()
    renderScreen()
    const checker = await section('Does a card earn here?')
    const input = within(checker).getByLabelText(/Merchant category code/)
    await user.type(input, '541')
    expect(within(checker).getByText(/four digits, such as 0742/)).toBeInTheDocument()
    await user.type(input, '1')
    expect(within(checker).getByText('5411: Supermarkets and grocery stores')).toBeInTheDocument()
    const results = within(checker).getAllByRole('listitem')
    expect(results[0]).toHaveTextContent(
      /Your Everyday Cashback.*Listed as 5411 \(Supermarkets\)\.Earns/,
    )
    expect(results[1]).toHaveTextContent(/Ash's Travel Miles.*Doesn't earn/)
    await user.clear(input)
    await user.type(input, '7011')
    expect(within(checker).getAllByText('Not on its lists')).toHaveLength(2)
  })

  it("lets you change your own card but only look at Ash's", async () => {
    const user = userEvent.setup()
    renderScreen()
    await user.click(await screen.findByRole('button', { name: /Everyday Cashback/ }))
    const mine = await screen.findByRole('dialog', { name: 'Your Everyday Cashback ·· 4242' })
    expect(within(mine).getByRole('button', { name: 'Edit card' })).toBeInTheDocument()
    expect(within(mine).getByRole('form', { name: 'Add codes' })).toBeInTheDocument()
    await user.click(within(mine).getByRole('button', { name: 'Close' }))

    await user.click(screen.getByRole('button', { name: /Travel Miles/ }))
    const theirs = await screen.findByRole('dialog', { name: "Ash's Travel Miles" })
    expect(within(theirs).queryByRole('button', { name: 'Edit card' })).not.toBeInTheDocument()
    expect(within(theirs).queryByRole('form', { name: 'Add codes' })).not.toBeInTheDocument()
    expect(within(theirs).queryByRole('button', { name: /^Take / })).not.toBeInTheDocument()
  })

  it('adds a card and opens it', async () => {
    const user = userEvent.setup()
    renderScreen()
    await user.click(await screen.findByRole('button', { name: 'Add a card' }))
    const form = await screen.findByRole('dialog', { name: 'Add a card' })
    await user.type(within(form).getByLabelText('Card name'), 'Groceries Plus')
    await user.click(within(form).getByRole('button', { name: 'Save card' }))
    expect(toast).toHaveBeenCalledWith('Card saved')
    const opened = await screen.findByRole('dialog', { name: 'Your Groceries Plus' })
    await user.click(within(opened).getByRole('button', { name: 'Close' }))
    const yours = await section('Your cards')
    expect(within(yours).getByText('Groceries Plus')).toBeInTheDocument()
  })

  it('removes your own card once you confirm', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderScreen()
    await user.click(await screen.findByRole('button', { name: /Everyday Cashback/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Your Everyday Cashback ·· 4242' })
    await user.click(within(sheet).getByRole('button', { name: 'Remove card' }))
    expect(toast).toHaveBeenCalledWith('Card removed')
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Everyday Cashback/ })).not.toBeInTheDocument(),
    )
    expect(within(await section('Your cards')).getByText('None yet.')).toBeInTheDocument()
  })
})

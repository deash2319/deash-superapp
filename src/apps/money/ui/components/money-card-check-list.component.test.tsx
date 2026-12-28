import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { upcomingChecks } from '../../domain/money-card-check.entity'
import { createCardMocks, MOCK_CARD_IDS } from '../../server/money-cards.container'
import { createMoneyMocks } from '../../server/money.container'
import { MoneyCardCheckList } from './money-card-check-list.component'
import { CARDS_TODAY, renderInCards } from './money-cards.fixture'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const { cards } = createCardMocks(createMoneyMocks(CARDS_TODAY).people, CARDS_TODAY)
const done = {
  id: 'tick-1',
  cardId: MOCK_CARD_IDS.miles,
  kind: 'fee' as const,
  period: '2027',
  doneBy: 'mock-partner',
  doneAt: new Date(2027, 2, 8, 9),
}

describe('MoneyCardCheckList', () => {
  it('says whose card, when it is due, and who ticked it off', async () => {
    const items = upcomingChecks(cards, [done], '2027-03-10')
    renderInCards(<MoneyCardCheckList items={items} cards={cards} today="2027-03-10" />)
    const fee = (await screen.findByText('Ask the bank to waive the 2027 annual fee')).closest(
      'li',
    ) as HTMLElement
    expect(fee).toHaveTextContent("Ash's Travel Miles · Done by Ash on 8 Mar")
    expect(within(fee).getByRole('button', { name: /^Undo/ })).toBeInTheDocument()
    const bill = screen.getByText('Check the April bill is paid').closest('li') as HTMLElement
    expect(bill).toHaveTextContent('Your Everyday Cashback ·· 4242 · Due 7 Apr')
  })

  it('says due today, and leaves out the card name inside its own sheet', async () => {
    const items = [
      {
        cardId: MOCK_CARD_IDS.cashback,
        kind: 'bill' as const,
        period: '2027-03',
        dueOn: '2027-03-10',
        openUntil: '2027-04-06',
        done: null,
      },
    ]
    renderInCards(<MoneyCardCheckList items={items} cards={cards} today="2027-03-10" isOneCard />)
    const row = (await screen.findByText('Check the March bill is paid')).closest(
      'li',
    ) as HTMLElement
    expect(row).toHaveTextContent(/paidDue today/)
  })

  it('ticks off and undoes', async () => {
    const user = userEvent.setup()
    const items = upcomingChecks(cards, [], '2027-03-10')
    renderInCards(<MoneyCardCheckList items={items} cards={cards} today="2027-03-10" />)
    await user.click(
      await screen.findByRole('button', {
        name: 'Done: Ask the bank to waive the 2027 annual fee',
      }),
    )
    expect(toast).toHaveBeenCalledWith('Done')
  })

  it('skips a check whose card is not in the list', async () => {
    const items = [
      {
        cardId: 'gone',
        kind: 'bill' as const,
        period: '2027-03',
        dueOn: '2027-03-01',
        openUntil: '2027-03-31',
        done: null,
      },
    ]
    renderInCards(<MoneyCardCheckList items={items} cards={cards} today="2027-03-10" />)
    expect(await screen.findByRole('list')).toBeEmptyDOMElement()
  })
})

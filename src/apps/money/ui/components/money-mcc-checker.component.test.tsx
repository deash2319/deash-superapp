import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createCardMocks, MOCK_CARD_IDS } from '../../server/money-cards.container'
import { createMoneyMocks } from '../../server/money.container'
import { CARDS_TODAY, renderInCards } from './money-cards.fixture'
import { MoneyMccChecker } from './money-mcc-checker.component'

const { cards, rules } = createCardMocks(createMoneyMocks(CARDS_TODAY).people, CARDS_TODAY)

describe('MoneyMccChecker', () => {
  it('takes digits only, and shows nothing until there are four', async () => {
    const user = userEvent.setup()
    renderInCards(<MoneyMccChecker cards={cards} rules={rules} />)
    const input = await screen.findByLabelText(/Merchant category code/)
    await user.type(input, '58a1')
    expect(input).toHaveValue('581')
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('warns when a code is on both lists', async () => {
    const user = userEvent.setup()
    const both = [
      ...rules,
      {
        id: 'extra',
        cardId: MOCK_CARD_IDS.cashback,
        list: 'excluded' as const,
        from: 5812,
        to: 5812,
        note: null,
        createdAt: CARDS_TODAY,
      },
    ]
    renderInCards(<MoneyMccChecker cards={cards} rules={both} />)
    await user.type(await screen.findByLabelText(/Merchant category code/), '5812')
    const first = screen.getAllByRole('listitem')[0]
    expect(first).toHaveTextContent(
      "Listed as 5811–5814 (Dining), 5812. It is on both lists, so check the bank's terms.",
    )
    expect(first).toHaveTextContent("Doesn't earn")
  })

  it('asks for a card when there is none', async () => {
    const user = userEvent.setup()
    renderInCards(<MoneyMccChecker cards={[]} rules={[]} />)
    await user.type(await screen.findByLabelText(/Merchant category code/), '0742')
    expect(screen.getByText('0742')).toBeInTheDocument()
    expect(screen.getByText('Add a card to check it.')).toBeInTheDocument()
  })
})

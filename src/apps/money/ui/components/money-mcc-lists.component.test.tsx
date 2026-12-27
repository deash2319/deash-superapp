import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createCardMocks } from '../../server/money-cards.container'
import { createMoneyMocks } from '../../server/money.container'
import { CARDS_TODAY, renderInCards } from './money-cards.fixture'
import { MoneyMccLists } from './money-mcc-lists.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const { cards, rules } = createCardMocks(createMoneyMocks(CARDS_TODAY).people, CARDS_TODAY)
const [mine, theirs] = cards as [(typeof cards)[0], (typeof cards)[0]]

describe('MoneyMccLists', () => {
  it('shows both lists with names and notes', async () => {
    renderInCards(
      <MoneyMccLists card={mine} rules={rules.filter((rule) => rule.cardId === mine.id)} canEdit />,
    )
    expect(await screen.findByText('5811–5814 · Dining')).toBeInTheDocument()
    expect(screen.getByText('9399 · Government')).toBeInTheDocument()
  })

  it('adds codes typed the way banks write them, and says when they were there already', async () => {
    const user = userEvent.setup()
    renderInCards(<MoneyMccLists card={mine} rules={[]} canEdit />)
    const form = await screen.findByRole('form', { name: 'Add codes' })
    await user.type(within(form).getByLabelText('Codes'), '4111 - 4112, 0742')
    await user.type(within(form).getByLabelText('Note (optional)'), 'Transport')
    await user.click(within(form).getByRole('button', { name: 'Add codes' }))
    expect(toast).toHaveBeenCalledWith('Added 2 to the list')
    expect(within(form).getByLabelText('Codes')).toHaveValue('')
  })

  it('says what is wrong with codes it cannot read', async () => {
    const user = userEvent.setup()
    renderInCards(<MoneyMccLists card={mine} rules={[]} canEdit />)
    const form = await screen.findByRole('form', { name: 'Add codes' })
    await user.type(within(form).getByLabelText('Codes'), '581')
    await user.click(within(form).getByRole('button', { name: 'Add codes' }))
    expect(within(form).getByRole('alert')).toHaveTextContent('Type four-digit codes')
    expect(toast).not.toHaveBeenCalled()
  })

  it('takes a code off once you confirm', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    renderInCards(
      <MoneyMccLists card={mine} rules={rules.filter((rule) => rule.cardId === mine.id)} canEdit />,
    )
    const remove = await screen.findByRole('button', {
      name: "Take 9399 off Doesn't earn (blacklist)",
    })
    await user.click(remove)
    expect(toast).not.toHaveBeenCalled()
    await user.click(remove)
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(toast).toHaveBeenCalledWith('Taken off the list')
  })

  it("shows the other person's lists without changing them", async () => {
    renderInCards(
      <MoneyMccLists
        card={theirs}
        rules={rules.filter((rule) => rule.cardId === theirs.id)}
        canEdit={false}
      />,
    )
    expect(await screen.findByText('4511 · Airlines')).toBeInTheDocument()
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says when a list is empty', async () => {
    renderInCards(<MoneyMccLists card={mine} rules={[]} canEdit={false} />)
    expect(await screen.findAllByText('None yet.')).toHaveLength(2)
  })
})

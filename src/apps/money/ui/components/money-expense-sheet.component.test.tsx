import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { versionOf } from '../../domain/money-bill-version.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { testBill } from '../../domain/money-shared-expense.fixture'
import { createMockMoneyContainer, createMoneyMocks } from '../../server/money.container'
import { MoneyExpenseSheet, type ExpenseSheetTarget } from './money-expense-sheet.component'
import { LAST_CURRENCY_KEY, RATES_KEY } from '../hooks/use-money-rates.hook'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const mocks = createMoneyMocks(today)
const burntEnds = mocks.expenses.find(({ description }) => description === 'Burnt Ends')

const renderSheet = (target: ExpenseSheetTarget) => {
  const onClose = vi.fn()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyExpenseSheet target={target} onClose={onClose} />
    </MoneyStore>,
  )
  return onClose
}

/** Opens the category row and taps one. */
const pickCategory = async (
  user: ReturnType<typeof userEvent.setup>,
  sheet: ReturnType<typeof within>,
  name: string,
) => {
  const row = sheet.getByRole('button', { name: /^Category/ })
  if (row.getAttribute('aria-expanded') === 'false') await user.click(row)
  await user.click(sheet.getByRole('button', { name }))
}

beforeEach(() => localStorage.clear())

describe('MoneyExpenseSheet', () => {
  it('adds a shared bill split in half', async () => {
    const user = userEvent.setup()
    const onClose = renderSheet('new')
    const sheet = await screen.findByRole('dialog', { name: 'Add a bill' })
    expect(within(sheet).getByText('You and Ash both see this.')).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('What was it'), 'IKEA')
    await user.type(within(sheet).getByLabelText('Amount (SGD)'), '240')
    await user.click(within(sheet).getByRole('button', { name: 'Save' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('files a bill under a small category, and can take it out again', async () => {
    const user = userEvent.setup()
    renderSheet(burntEnds as SharedExpense)
    const sheet = within(await screen.findByRole('dialog', { name: 'Edit bill' }))
    const category = sheet.getByRole('button', { name: /^Category/ })
    expect(category).toHaveTextContent('🍽️ Restaurant')
    await pickCategory(user, sheet, 'Ramen')
    expect(category).toHaveTextContent('🍜 Ramen')
    await pickCategory(user, sheet, 'No category')
    expect(category).toHaveTextContent('No category')
  })

  it('leaves a new bill to be sorted, and a waiting one too', async () => {
    const user = userEvent.setup()
    renderSheet('new')
    const added = within(await screen.findByRole('dialog', { name: 'Add a bill' }))
    const category = added.getByRole('button', { name: /^Category/ })
    expect(category).toHaveTextContent('Sorted for you')
    await pickCategory(user, added, 'Ramen')
    await pickCategory(user, added, 'Sorted for you')
    expect(category).toHaveTextContent('Sorted for you')
    expect(added.queryByText(/will be remembered/)).toBeNull()
    cleanup()
    renderSheet(testBill('Shopee', { isToSort: true }))
    const waiting = within(await screen.findByRole('dialog', { name: 'Edit bill' }))
    expect(waiting.getByRole('button', { name: /^Category/ })).toHaveTextContent('Sorted for you')
  })

  it('says what it was sorted as, until another is picked', async () => {
    const user = userEvent.setup()
    renderSheet({ ...(burntEnds as SharedExpense), sortedBy: 'auto' })
    const sheet = within(await screen.findByRole('dialog', { name: 'Edit bill' }))
    await user.click(sheet.getByRole('button', { name: /^Category/ }))
    const caption = 'Sorted for you as Restaurant. Pick another and it will be remembered.'
    expect(sheet.getByText(caption)).toBeInTheDocument()
    await pickCategory(user, sheet, 'Ramen')
    expect(sheet.queryByText(caption)).toBeNull()
  })

  it('promises nothing for a description without words', async () => {
    renderSheet({ ...(burntEnds as SharedExpense), description: '7/11', sortedBy: 'auto' })
    const sheet = within(await screen.findByRole('dialog', { name: 'Edit bill' }))
    expect(sheet.getByText('Sorted for you as Restaurant.')).toBeInTheDocument()
  })

  it('says nothing of sorting for a category that one of you picked', async () => {
    renderSheet({ ...(burntEnds as SharedExpense), sortedBy: 'person' })
    const sheet = within(await screen.findByRole('dialog', { name: 'Edit bill' }))
    expect(sheet.queryByText(/^Sorted for you/)).toBeNull()
  })

  describe('in another currency', () => {
    const keepRates = () =>
      localStorage.setItem(
        RATES_KEY,
        JSON.stringify({
          readOn: '2026-12-20',
          rates: { date: '2026-12-20', perSgd: { JPY: 125 } },
        }),
      )
    const yen = { currency: 'JPY', amount: 3200, rate: 125, isEstimate: true } as const

    it('splits about what it comes to, and has the currency first next time', async () => {
      keepRates()
      const user = userEvent.setup()
      const onClose = renderSheet('new')
      const sheet = within(await screen.findByRole('dialog', { name: 'Add a bill' }))
      await user.type(sheet.getByLabelText('What was it'), 'Ramen in Shibuya')
      await user.selectOptions(sheet.getByLabelText('Currency'), 'JPY ¥')
      await user.click(sheet.getByRole('button', { name: 'Save' }))
      expect(sheet.getByRole('alert')).toHaveTextContent('Enter an amount in JPY.')
      await user.type(sheet.getByLabelText('Amount (JPY)'), '3,200')
      expect(sheet.getByText('About S$25.60 (estimate)')).toBeInTheDocument()
      expect(sheet.getAllByText('$12.80')).toHaveLength(2)
      await user.click(sheet.getByRole('button', { name: 'Save' }))
      expect(onClose).toHaveBeenCalled()
      expect(localStorage.getItem(LAST_CURRENCY_KEY)).toBe('JPY')
    })

    it('keeps exact amounts in proportion when the card amount is typed', async () => {
      const user = userEvent.setup()
      renderSheet(
        testBill('Ramen', {
          amountCents: 2560,
          otherOwesCents: 640,
          overseas: yen,
          paidBy: 'mock-me',
        }),
      )
      const sheet = within(await screen.findByRole('dialog', { name: 'Edit bill' }))
      expect(sheet.getByLabelText('Amount (JPY)')).toHaveValue('3200')
      expect(sheet.getByLabelText('Ash owes you')).toHaveValue('6.40')
      await user.click(sheet.getByRole('button', { name: 'Use card amount' }))
      const card = sheet.getByLabelText('What the card charged (SGD)')
      await user.type(card, '28')
      expect(sheet.getByLabelText('Ash owes you')).toHaveValue('7.00')
      expect(sheet.getByLabelText('Your share')).toHaveValue('21.00')
    })

    it('keeps them in proportion too when a bill was logged in the wrong currency', async () => {
      keepRates()
      const user = userEvent.setup()
      renderSheet(
        testBill('Ramen', { amountCents: 10_000, otherOwesCents: 3000, paidBy: 'mock-me' }),
      )
      const sheet = within(await screen.findByRole('dialog', { name: 'Edit bill' }))
      await user.selectOptions(sheet.getByLabelText('Currency'), 'JPY ¥')
      expect(sheet.getByText('About S$0.80 (estimate)')).toBeInTheDocument()
      expect(sheet.getByLabelText('Ash owes you')).toHaveValue('0.24')
      await user.selectOptions(sheet.getByLabelText('Currency'), 'SGD S$')
      expect(sheet.getByLabelText('Ash owes you')).toHaveValue('30.00')
    })
  })

  describe('by percentage', () => {
    const openNew = async (target: ExpenseSheetTarget = 'new') => {
      const app = createMockMoneyContainer('sample', today)
      const save = vi.spyOn(app, 'saveSharedExpense')
      const actions = {
        ...app,
        getOverview: ({ month }: { month: string }) => app.getOverview({ month, today }),
      }
      render(
        <MoneyStore start="sample" today={today} actions={actions}>
          <MoneyExpenseSheet target={target} onClose={vi.fn()} />
        </MoneyStore>,
      )
      const sheet = within(await screen.findByRole('dialog'))
      return { save, sheet }
    }

    it('starts from the category’s usual split, and saves it', async () => {
      const user = userEvent.setup()
      const { save, sheet } = await openNew()
      await user.type(sheet.getByLabelText('What was it'), 'Mortgage')
      await user.type(sheet.getByLabelText('Amount (SGD)'), '2000')
      expect(sheet.getByRole('slider')).toHaveAttribute('aria-valuenow', '50')
      expect(sheet.getByText('Ash owes you').parentElement).toHaveTextContent('$1,000.00')
      await pickCategory(user, sheet, 'Utilities')
      expect(sheet.getByRole('slider')).toHaveAttribute('aria-valuenow', '65')
      expect(sheet.getByText('Ash owes you').parentElement).toHaveTextContent('$700.00')
      await user.click(sheet.getByRole('button', { name: 'Ash' }))
      expect(sheet.getByText('You owe Ash').parentElement).toHaveTextContent('$1,300.00')
      await user.click(sheet.getByRole('button', { name: 'Save' }))
      expect(save).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          paidBy: 'mock-partner',
          splitMode: 'percent',
          percentSplit: { personId: 'mock-me', percent: 65 },
        }),
        'mock-me',
        [],
      )
      expect(await save.mock.results[0]?.value).toMatchObject({
        value: { otherOwesCents: 130_000 },
      })
    })

    it('keeps a split you picked when the category changes after it', async () => {
      const user = userEvent.setup()
      const { sheet } = await openNew()
      await user.click(sheet.getByRole('button', { name: '35/65' }))
      await pickCategory(user, sheet, 'Home and mortgage')
      expect(sheet.getByRole('slider')).toHaveAttribute('aria-valuenow', '35')
    })

    it('records the wallet Ash bought as all for you', async () => {
      const user = userEvent.setup()
      const { save, sheet } = await openNew()
      await user.type(sheet.getByLabelText('What was it'), 'Wallet')
      await user.type(sheet.getByLabelText('Amount (SGD)'), '70')
      await user.click(sheet.getByRole('button', { name: 'Ash' }))
      await user.click(sheet.getByRole('button', { name: '100/0' }))
      expect(sheet.getByText('You owe Ash').parentElement).toHaveTextContent('$70.00')
      await user.click(sheet.getByRole('button', { name: 'Save' }))
      expect(await save.mock.results[0]?.value).toMatchObject({
        value: { paidBy: 'mock-partner', otherOwesCents: 7000 },
      })
    })

    it('opening and saving an old 70/30 bill changes nothing', async () => {
      const user = userEvent.setup()
      const logged = {
        ...(burntEnds as SharedExpense),
        amountCents: 20_001,
        otherOwesCents: 14_000,
        otherOwesPercent: 70,
      }
      const { save, sheet } = await openNew(logged)
      expect(sheet.getByRole('slider')).toHaveAttribute('aria-valuenow', '70')
      await user.click(sheet.getByRole('button', { name: 'Save' }))
      expect(save).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          amountCents: 20_001,
          percentSplit: { personId: 'mock-me', percent: 70 },
        }),
        'mock-me',
        [versionOf(logged)],
      )
    })

    it('leaves a logged bill’s own split when the category changes', async () => {
      const user = userEvent.setup()
      const logged = {
        ...(burntEnds as SharedExpense),
        amountCents: 20_000,
        otherOwesCents: 16_000,
        otherOwesPercent: 80,
      }
      const { sheet } = await openNew(logged)
      await pickCategory(user, sheet, 'Home and mortgage')
      expect(sheet.getByRole('slider')).toHaveAttribute('aria-valuenow', '80')
      expect(sheet.getByText('You owe Ash').parentElement).toHaveTextContent('$160.00')
    })
  })

  it('takes exact amounts, and refuses a share above the total', async () => {
    const user = userEvent.setup()
    const onClose = renderSheet('new')
    const sheet = await screen.findByRole('dialog', { name: 'Add a bill' })
    await user.type(within(sheet).getByLabelText('What was it'), 'Concert tickets')
    await user.type(within(sheet).getByLabelText('Amount (SGD)'), '300')
    await user.click(within(sheet).getByRole('button', { name: 'Enter exact amounts' }))
    const owes = within(sheet).getByLabelText('Ash owes you')
    await user.clear(owes)
    await user.type(owes, '400')
    await user.click(within(sheet).getByRole('button', { name: 'Save' }))
    // Beside the button, which stays in reach while the form scrolls.
    expect(within(sheet).getByRole('alert').closest('[data-over-page]')).toContainElement(
      within(sheet).getByRole('button', { name: 'Save' }),
    )
    expect(within(sheet).getByRole('alert')).toHaveTextContent(
      'Each share has to be between $0 and the total.',
    )
    await user.clear(owes)
    await user.type(owes, '120')
    await user.click(within(sheet).getByRole('button', { name: 'Save' }))
    expect(onClose).toHaveBeenCalled()
  })

  describe('on an itemised bill', () => {
    const itemised = burntEnds && {
      ...burntEnds,
      servicePercent: 10,
      gstPercent: 9,
      items: [
        { id: 'i1', name: 'Rib', amountCents: 20_000, forWhom: 'both' as const, position: 0 },
        { id: 'i2', name: 'Wine', amountCents: 5_000, forWhom: 'other' as const, position: 1 },
      ],
    }

    const openItemised = async () => {
      const app = createMockMoneyContainer('sample', today)
      const save = vi.spyOn(app, 'saveSharedExpense').mockResolvedValue({
        ok: true,
        value: itemised as SharedExpense,
      })
      const actions = {
        ...app,
        getOverview: ({ month }: { month: string }) => app.getOverview({ month, today }),
      }
      render(
        <MoneyStore start="sample" today={today} actions={actions}>
          <MoneyExpenseSheet target={itemised as SharedExpense} onClose={vi.fn()} />
        </MoneyStore>,
      )
      return { save, sheet: await screen.findByRole('dialog', { name: 'Edit bill' }) }
    }

    it('keeps the items when only the name changes', async () => {
      const user = userEvent.setup()
      const { save, sheet } = await openItemised()
      expect(within(sheet).getByText(/Split by 2 items: \$310.00 in all/)).toBeInTheDocument()
      expect(within(sheet).queryByLabelText('Amount (SGD)')).not.toBeInTheDocument()
      await user.type(within(sheet).getByLabelText('What was it'), ' again')
      await user.click(within(sheet).getByRole('button', { name: 'Save' }))
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ description: 'Burnt Ends again', splitMode: 'items' }),
        'mock-me',
        [versionOf(itemised as SharedExpense)],
      )
    })

    it('says the items go before it lets the amount change', async () => {
      const user = userEvent.setup()
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
      const { save, sheet } = await openItemised()
      const change = within(sheet).getByRole('button', { name: 'Change the amount or split' })
      await user.click(change)
      expect(confirm).toHaveBeenCalledWith(expect.stringContaining('removes its 2 items'))
      expect(within(sheet).queryByLabelText('Amount (SGD)')).not.toBeInTheDocument()

      confirm.mockReturnValue(true)
      await user.click(change)
      await user.clear(within(sheet).getByLabelText('Amount (SGD)'))
      await user.type(within(sheet).getByLabelText('Amount (SGD)'), '200')
      await user.click(within(sheet).getByRole('button', { name: 'Save' }))
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ amountCents: 20_000, splitMode: 'percent' }),
        'mock-me',
        [versionOf(itemised as SharedExpense)],
      )
    })
  })

  it('only takes the category and note of your part of a receipt with friends', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const app = createMockMoneyContainer('sample', today)
    const save = vi.spyOn(app, 'saveSharedExpense').mockReturnValue(new Promise(() => {}))
    const scanned = { ...(burntEnds as SharedExpense), scanId: 'scan', items: [] }
    const onClose = vi.fn()
    // Outside of Next, `next/link` is the one that asks this router.
    const router = { prefetch: async () => {}, push: vi.fn() } as unknown as ComponentProps<
      typeof RouterContext
    >['value']
    const actions = {
      ...app,
      getOverview: ({ month }: { month: string }) => app.getOverview({ month, today }),
    }
    render(
      <RouterContext value={router}>
        <MoneyStore start="sample" today={today} actions={actions}>
          <MoneyExpenseSheet target={scanned} onClose={onClose} />
        </MoneyStore>
      </RouterContext>,
    )
    const sheet = within(await screen.findByRole('dialog', { name: 'Edit bill' }))
    const receipt = sheet.getByRole('link', { name: /Change the receipt/ })
    expect(receipt).toHaveAttribute('href', '/money/scan/scan')
    // The page behind is kept, so a sheet left open would still be there with the old amounts.
    await user.keyboard('{Control>}')
    await user.click(receipt)
    await user.keyboard('{/Control}')
    expect(onClose, 'opened in a new tab').not.toHaveBeenCalled()
    await user.click(receipt)
    expect(onClose).toHaveBeenCalledOnce()
    expect(sheet.queryByLabelText('What was it')).not.toBeInTheDocument()
    expect(sheet.queryByRole('slider')).not.toBeInTheDocument()
    expect(sheet.queryByLabelText('Date')).not.toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: 'Delete bill' }))
    expect(confirm).toHaveBeenCalledWith(
      'Delete Burnt Ends for both of you, with what friends owe for it?',
    )
    await user.click(sheet.getByRole('button', { name: /^Note/ }))
    await user.type(sheet.getByLabelText('Note'), 'Birthday')
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(save.mock.calls[0]?.[0]).toMatchObject({
      description: 'Burnt Ends',
      splitMode: 'items',
      note: 'Birthday',
    })
  })

  it('opens a bill filled in and deletes it once confirmed', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onClose = renderSheet(burntEnds ?? null)
    const sheet = await screen.findByRole('dialog', { name: 'Edit bill' })
    expect(within(sheet).getByLabelText('What was it')).toHaveValue('Burnt Ends')
    expect(within(sheet).getByRole('button', { name: 'Ash' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(sheet).getByRole('slider')).toHaveAttribute('aria-valuenow', '50')
    await user.click(within(sheet).getByRole('button', { name: 'Delete bill' }))
    expect(toast).toHaveBeenCalledWith('Deleted')
    expect(onClose).toHaveBeenCalled()
  })
})

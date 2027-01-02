import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { BILL_QUEUE_KEY } from '../../domain/money-bill-queue.entity'
import { MoneyStore } from '../components/money-store.component'
import { createMockMoneyContainer, type MoneyServerActions } from '../../server/money.container'
import { balanceHeadline, MoneyUsScreen } from './money-us.screen'

vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  usePathname: () => '/money/us',
}))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const renderUs = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <MoneyStore start={start} today={today}>
      <MoneyUsScreen />
    </MoneyStore>,
  )

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

/** Us on the database, with the save under the test's control. */
const renderUsOn = (saveSharedExpense?: MoneyServerActions['saveSharedExpense']) => {
  const app = createMockMoneyContainer('sample', today)
  const actions: MoneyServerActions = {
    ...app,
    saveSharedExpense: saveSharedExpense ?? app.saveSharedExpense,
    deleteSharedExpense: vi.fn(app.deleteSharedExpense),
    getOverview: ({ month }) => app.getOverview({ month, today }),
  }
  render(
    <MoneyStore start="sample" today={today} actions={actions}>
      <MoneyUsScreen />
    </MoneyStore>,
  )
  return { app, actions }
}

const addPowerBill = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Add shared expense' }))
  const sheet = within(await screen.findByRole('dialog', { name: 'Add shared expense' }))
  await user.type(sheet.getByLabelText('What was it'), 'Power bill')
  await user.type(sheet.getByLabelText('Amount'), '100')
  await user.type(sheet.getByLabelText('Note (optional)'), 'January')
  return sheet
}

const row = () => screen.getByText('Power bill').closest('li')

describe('MoneyUsScreen', () => {
  it('shows who owes whom and who paid what', async () => {
    renderUs()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ash owes you $410' }),
    ).toBeInTheDocument()
    expect(screen.getByText('You and Ash see this')).toBeInTheDocument()
    expect(screen.getByText('You paid').nextSibling).toHaveTextContent('$1,480')
    expect(screen.getByText('Ash paid').nextSibling).toHaveTextContent('$660')
    expect(screen.getByText('Total, split 50/50').nextSibling).toHaveTextContent('$2,140')
    expect(screen.getByRole('list', { name: 'Shared spending by category' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Wedding pot' })).toBeInTheDocument()
    expect(screen.getByText('28 Nov: Ash paid you $300.00')).toBeInTheDocument()
  })

  it('leads to what friends owe', async () => {
    renderUs()
    const nav = within(await screen.findByRole('navigation', { name: 'Us' }))
    expect(nav.getByRole('link', { name: 'Friends' })).toHaveAttribute('href', '/money/us/friends')
    expect(nav.getByRole('link', { name: 'The two of us' })).toHaveAttribute('aria-current', 'page')
  })

  it('settles up, and the two of you are even', async () => {
    const user = userEvent.setup()
    renderUs()
    await user.click(await screen.findByRole('button', { name: 'Settle up' }))
    const sheet = await screen.findByRole('dialog', { name: 'Settle up' })
    await user.click(within(sheet).getByRole('button', { name: 'Record payment' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'You and Ash are even' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Settle up' })).not.toBeInTheDocument()
  })

  it('adds a shared expense, and the balance moves', async () => {
    const user = userEvent.setup()
    renderUs()
    await user.click(await screen.findByRole('button', { name: 'Add shared expense' }))
    const sheet = await screen.findByRole('dialog', { name: 'Add shared expense' })
    await user.type(within(sheet).getByLabelText('What was it'), 'IKEA')
    await user.type(within(sheet).getByLabelText('Amount'), '100')
    await user.click(within(sheet).getByRole('button', { name: 'Save to Us' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ash owes you $460' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^IKEA/ })).toBeInTheDocument()
  })

  describe('while a bill is being saved', () => {
    const never = () => new Promise<never>(() => {})
    const noSignal = () => Promise.reject(new TypeError('Failed to fetch'))

    it('closes the form and lists the bill before the server answers', async () => {
      const user = userEvent.setup()
      renderUsOn(never)
      await addPowerBill(user)
      await user.click(screen.getByRole('button', { name: 'Save to Us' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(row()).toHaveTextContent('Saving')
    })

    it('the balance changes only after it is saved', async () => {
      const user = userEvent.setup()
      let answer = () => {}
      const app = createMockMoneyContainer('sample', today)
      const { actions } = renderUsOn(async (draft, sentBy) => {
        await new Promise<void>((resolve) => (answer = resolve))
        return app.saveSharedExpense(draft, sentBy)
      })
      actions.getOverview = ({ month }) => app.getOverview({ month, today })
      await addPowerBill(user)
      await user.click(screen.getByRole('button', { name: 'Save to Us' }))
      expect(screen.getByRole('heading', { level: 1, name: 'Ash owes you $410' })).toBeVisible()
      answer()
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Ash owes you $460' }),
      ).toBeVisible()
      expect(row()).toHaveTextContent('You paid, Ash owes $50.00')
    })

    it('a form with a mistake stays open and queues nothing', async () => {
      const user = userEvent.setup()
      renderUsOn(never)
      const sheet = await addPowerBill(user)
      await user.clear(sheet.getByLabelText('Amount'))
      await user.click(sheet.getByRole('button', { name: 'Save to Us' }))
      expect(sheet.getByRole('alert')).toHaveTextContent('Enter an amount above $0.')
      await user.type(sheet.getByLabelText('Amount'), '5')
      await user.clear(sheet.getByLabelText('Date'))
      await user.click(sheet.getByRole('button', { name: 'Save to Us' }))
      expect(sheet.getByRole('alert')).toHaveTextContent('Pick a date.')
      expect(localStorage.getItem(BILL_QUEUE_KEY('mock-me'))).toBeNull()
    })

    it('a bill waiting for signal says "Waiting for signal"', async () => {
      const user = userEvent.setup()
      renderUsOn(noSignal)
      await addPowerBill(user)
      await user.click(screen.getByRole('button', { name: 'Save to Us' }))
      await waitFor(() => expect(row()).toHaveTextContent('Waiting for signal'))
    })

    it('a bill kept while signed out says so', async () => {
      const user = userEvent.setup()
      renderUsOn(async () => ({ ok: false, error: 'signed-out' }))
      await addPowerBill(user)
      await user.click(screen.getByRole('button', { name: 'Save to Us' }))
      await waitFor(() => expect(row()).toHaveTextContent('Sign in again to save'))
    })

    it('a refused bill says "Not saved. Try again" and opens with everything typed', async () => {
      const user = userEvent.setup()
      const save = vi.fn<MoneyServerActions['saveSharedExpense']>(async () => ({
        ok: false,
        error: 'invalid-input',
      }))
      renderUsOn(save)
      await addPowerBill(user)
      await user.click(screen.getByRole('button', { name: 'Save to Us' }))
      await waitFor(() => expect(row()).toHaveTextContent('Not saved. Try again'))
      expect(toast.error).toHaveBeenCalledWith(
        '“Power bill” is not saved. Open it in Us, December, to try again.',
      )
      await user.click(screen.getByRole('button', { name: /^Power bill/ }))
      const sheet = within(await screen.findByRole('dialog', { name: 'Edit shared expense' }))
      expect(sheet.getByLabelText('What was it')).toHaveValue('Power bill')
      expect(sheet.getByLabelText('Amount')).toHaveValue('100.00')
      expect(sheet.getByLabelText('Note (optional)')).toHaveValue('January')
      expect(sheet.getByText(/^This is not saved yet/)).toBeInTheDocument()
      await user.click(sheet.getByRole('button', { name: 'Try again' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
      expect(save.mock.calls[1]?.[0]).toEqual(save.mock.calls[0]?.[0])
    })

    it('deleting an unsent bill also deletes it where it may have arrived unheard', async () => {
      const user = userEvent.setup()
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const { actions } = renderUsOn(noSignal)
      await addPowerBill(user)
      await user.click(screen.getByRole('button', { name: 'Save to Us' }))
      await user.click(await screen.findByRole('button', { name: /^Power bill.*Waiting/ }))
      await user.click(await screen.findByRole('button', { name: 'Delete shared expense' }))
      expect(screen.queryByText('Power bill')).not.toBeInTheDocument()
      await waitFor(() => expect(actions.deleteSharedExpense).toHaveBeenCalledOnce())
      await waitFor(() => expect(localStorage.getItem(BILL_QUEUE_KEY('mock-me'))).toBeNull())
    })

    it('lets the person choose when both of you changed a bill', async () => {
      const user = userEvent.setup()
      const save = vi.fn<MoneyServerActions['saveSharedExpense']>(async () => ({
        ok: false,
        error: 'changed-meanwhile',
      }))
      renderUsOn(save)
      const rename = async () => {
        await user.click(await screen.findByRole('button', { name: /^Burnt Ends/ }))
        return within(await screen.findByRole('dialog', { name: 'Edit shared expense' }))
      }
      const first = await rename()
      await user.type(first.getByLabelText('What was it'), ' again')
      await user.click(first.getByRole('button', { name: 'Save to Us' }))
      await screen.findByRole('button', { name: /^Burnt Ends again.*Not saved/ })
      const sheet = await rename()
      expect(sheet.getByText(/^Ash changed this bill too/)).toHaveTextContent(
        'It is now $310.00. Ash paid, you owe $155.00. Yours is below.',
      )
      await user.click(sheet.getByRole('button', { name: 'Keep Ash’s' }))
      await waitFor(() => expect(screen.queryByText('Burnt Ends again')).not.toBeInTheDocument())
      expect(screen.getByText('Burnt Ends')).toBeInTheDocument()
      expect(localStorage.getItem(BILL_QUEUE_KEY('mock-me'))).toBeNull()
      expect(save).toHaveBeenCalledOnce()
    })

    it('deleting a saved bill drops an edit of it still waiting', async () => {
      const user = userEvent.setup()
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const { actions } = renderUsOn(noSignal)
      await user.click(await screen.findByRole('button', { name: /^Burnt Ends/ }))
      const edit = within(await screen.findByRole('dialog', { name: 'Edit shared expense' }))
      await user.type(edit.getByLabelText('What was it'), ' again')
      await user.click(edit.getByRole('button', { name: 'Save to Us' }))
      await user.click(await screen.findByRole('button', { name: /^Burnt Ends again.*Waiting/ }))
      await user.click(await screen.findByRole('button', { name: 'Delete shared expense' }))
      await waitFor(() => expect(screen.queryByText(/^Burnt Ends/)).not.toBeInTheDocument())
      expect(actions.deleteSharedExpense).toHaveBeenCalledOnce()
      expect(localStorage.getItem(BILL_QUEUE_KEY('mock-me'))).toBeNull()
    })

    it('says where a bill for another month went', async () => {
      const user = userEvent.setup()
      renderUsOn(never)
      const sheet = await addPowerBill(user)
      fireEvent.change(sheet.getByLabelText('Date'), { target: { value: '2026-11-28' } })
      await user.click(sheet.getByRole('button', { name: 'Save to Us' }))
      expect(screen.queryByText('Power bill')).not.toBeInTheDocument()
      expect(toast).toHaveBeenCalledWith('Saving it in November')
    })
  })

  it('opens a shared bill and a pot to edit', async () => {
    const user = userEvent.setup()
    renderUs()
    await user.click(await screen.findByRole('button', { name: /^Burnt Ends/ }))
    expect(await screen.findByRole('dialog', { name: 'Edit shared expense' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    const pot = screen.getByRole('region', { name: 'Wedding pot' })
    await user.click(within(pot).getByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('dialog', { name: 'Edit pot' })).toBeInTheDocument()
  })

  it('starts a new pot', async () => {
    const user = userEvent.setup()
    renderUs('empty')
    expect(
      await screen.findByText('Start a pot for something you are saving towards.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'New pot' }))
    const sheet = await screen.findByRole('dialog', { name: 'New pot' })
    await user.type(within(sheet).getByLabelText('Saving for'), 'Japan trip')
    await user.type(within(sheet).getByLabelText('Target'), '6000')
    await user.click(within(sheet).getByRole('button', { name: 'Save pot' }))
    expect(await screen.findByRole('region', { name: 'Japan trip pot' })).toBeInTheDocument()
  })
})

describe('balanceHeadline', () => {
  it('says who owes whom from your side', () => {
    expect(balanceHeadline(41_000, 'Ash')).toBe('Ash owes you $410')
    expect(balanceHeadline(-1_050, 'Ash')).toBe('You owe Ash $10.50')
    expect(balanceHeadline(0, 'Ash')).toBe('You and Ash are even')
  })
})

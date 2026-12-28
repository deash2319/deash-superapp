import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { WeddingStore } from '../components/wedding-store.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { toExpenseDraft, WeddingExpenseFormScreen } from './wedding-expense-form.screen'

const router = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

const Saved = () => {
  const { data } = useWeddingStore()
  return (
    <ul aria-label="Saved">
      {data.expenses.map((each) => (
        <li key={each.id}>
          {`${each.description}|${each.amountCents}|${each.category}|${each.vendorId}|${each.dueOn}|${each.paidOn}|${each.remind};`}
        </li>
      ))}
    </ul>
  )
}

const renderForm = async (expenseId: string | null) => {
  render(
    <WeddingStore start="sample">
      <WeddingExpenseFormScreen expenseId={expenseId} />
      <Saved />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { level: 1 })
}

const saved = () => screen.getByRole('list', { name: 'Saved' })

it('turns the form into a payment', () => {
  const values = {
    description: 'Cake',
    amount: '$1,204.30',
    category: 'food' as const,
    vendorId: '',
    dueOn: '2030-02-01',
    isPaid: false,
    paidOn: '2030-01-15',
    remind: true,
  }
  expect(toExpenseDraft(values)).toEqual({
    description: 'Cake',
    amountCents: 120_430,
    category: 'food',
    vendorId: null,
    dueOn: '2030-02-01',
    paidOn: null,
    remind: true,
  })
  expect(toExpenseDraft({ ...values, amount: 'lots', isPaid: true })).toMatchObject({
    amountCents: 0,
    paidOn: '2030-01-15',
  })
})

it('adds a payment for a vendor in its category', async () => {
  expect(await renderForm(null)).toHaveTextContent('Add expense')
  fireEvent.change(screen.getByLabelText('What it is for'), { target: { value: 'Bouquet' } })
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '120.50' } })
  fireEvent.change(screen.getByLabelText('Vendor'), { target: { value: 'vendor-2' } })
  expect(screen.getByRole('button', { name: 'Flowers' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.change(screen.getByLabelText('Due on'), { target: { value: '2030-02-01' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
  await vi.waitFor(() =>
    expect(saved()).toHaveTextContent('Bouquet|12050|flowers|vendor-2|2030-02-01|null|true;'),
  )
  expect(toast).toHaveBeenCalledWith('Payment added')
  expect(router.push).toHaveBeenCalledWith('/wedding/expenses')
})

it('marks a payment paid today', async () => {
  expect(await renderForm('expense-2')).toHaveTextContent('Edit payment')
  expect(screen.getByLabelText('What it is for')).toHaveValue('Venue balance')
  expect(screen.getByLabelText('Amount')).toHaveValue('2000')
  fireEvent.click(screen.getByRole('button', { name: 'Paid' }))
  expect(screen.getByLabelText('Paid on')).toHaveValue('2030-01-15')
  fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
  await vi.waitFor(() =>
    expect(saved()).toHaveTextContent(
      'Venue balance|200000|venue|vendor-1|2030-01-24|2030-01-15|true;',
    ),
  )
  expect(toast).toHaveBeenCalledWith('Payment saved')
})

it('turns off the due soon reminder', async () => {
  await renderForm('expense-9')
  fireEvent.click(screen.getByRole('checkbox', { name: /due soon/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
  await vi.waitFor(() =>
    expect(saved()).toHaveTextContent('Church donation|20000|church|null|2030-05-15|null|false;'),
  )
})

it('asks for an amount and what it is for', async () => {
  await renderForm(null)
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '50' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Say what it is for.')
  fireEvent.change(screen.getByLabelText('What it is for'), { target: { value: 'Cake' } })
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: 'abc' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter an amount.')
})

it('removes a payment after asking', async () => {
  await renderForm('expense-10')
  fireEvent.click(screen.getByRole('button', { name: 'Remove this payment' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Invitations printing removed'))
  expect(saved()).not.toHaveTextContent('Invitations printing')
})

it('says so when the payment is gone', async () => {
  await renderForm('no-such-payment')
  expect(screen.getByText('That payment is gone')).toBeInTheDocument()
})

import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingStore } from './wedding-store.component'
import { addLabel, WeddingQuickAdd } from './wedding-quick-add.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())

/** Says what the store holds, so the test can see what was added. */
const Readout = () => {
  const { data } = useWeddingStore()
  const added = data.guests.filter((guest) => guest.name === 'Mel')
  const groups = data.categories.map((category) => category.name).join(',')
  return (
    <p data-testid="readout">
      {`${added.length}|${added[0]?.side}|${added[0]?.dinnerUndecided}|${groups}`}
    </p>
  )
}

const QuickAdd = ({ onDone }: { onDone: () => void }) => {
  const { data } = useWeddingStore()
  return <WeddingQuickAdd categories={data.categories} onDone={onDone} />
}

const renderQuickAdd = async (onDone = vi.fn()) => {
  render(
    <WeddingStore start="sample">
      <QuickAdd onDone={onDone} />
      <Readout />
    </WeddingStore>,
  )
  return screen.findByRole('form', { name: 'Add people' })
}

it('labels the button with how many names it read', () => {
  expect(addLabel(0)).toBe('Add people')
  expect(addLabel(1)).toBe('Add 1 person')
  expect(addLabel(3)).toBe('Add 3 people')
})

it('asks for a name, and for a name for a new group', async () => {
  const form = await renderQuickAdd()
  fireEvent.click(within(form).getByRole('button', { name: 'Add people' }))
  expect(await within(form).findByRole('alert')).toHaveTextContent('at least one name')
  fireEvent.change(within(form).getByLabelText('Names'), { target: { value: 'Mel' } })
  fireEvent.change(within(form).getByLabelText('Group'), { target: { value: 'new' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Add 1 person' }))
  expect(await within(form).findByRole('alert')).toHaveTextContent('Give the new group a name')
})

it('adds people into a new group, on one side, with one plan', async () => {
  const onDone = vi.fn()
  const form = await renderQuickAdd(onDone)
  fireEvent.change(within(form).getByLabelText('Names'), { target: { value: 'Mel' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Both' }))
  fireEvent.click(within(form).getByRole('button', { name: 'Waitlist' }))
  fireEvent.change(within(form).getByLabelText('Group'), { target: { value: 'new' } })
  fireEvent.change(within(form).getByLabelText('New group name'), { target: { value: 'SAICO' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Add 1 person' }))
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  expect(toast).toHaveBeenCalledWith('Added Mel')
  expect(screen.getByTestId('readout')).toHaveTextContent(
    '1|both|true|Family,Church friends,Uni,Work,VIP,SAICO',
  )
  expect(within(form).getByLabelText('Names')).toHaveValue('')
})

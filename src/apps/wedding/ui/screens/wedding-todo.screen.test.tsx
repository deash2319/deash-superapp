import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { WeddingStore, type WeddingStart } from '../components/wedding-store.component'
import { WeddingTodoScreen } from './wedding-todo.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

const renderTodo = async (start: WeddingStart = 'sample') => {
  render(
    <WeddingStore start={start}>
      <WeddingTodoScreen />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { name: 'To-do', level: 1 })
}

const section = (name: RegExp) => within(screen.getByRole('region', { name }))

it('splits the list into to do and done, with progress at the bottom', async () => {
  await renderTodo()
  expect(screen.getByRole('heading', { name: 'To do · 4' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Done · 3' })).toBeInTheDocument()
  const open = section(/^To do/).getAllByRole('button', { name: /^Mark done/ })
  expect(open.map((button) => button.getAttribute('aria-label'))).toEqual([
    'Mark done: Confirm the menu tasting',
    'Mark done: Order the invitations',
    'Mark done: Plan the seating',
    'Mark done: Buy wedding shoes',
  ])
  expect(section(/^Done/).getAllByRole('button', { name: /^Mark not done/ })[0]).toHaveAttribute(
    'aria-label',
    'Mark not done: Send save-the-dates',
  )
  expect(screen.getByRole('region', { name: 'Progress' })).toHaveTextContent('3 of 7 done')
  expect(screen.getByRole('progressbar', { name: 'Done' })).toHaveAttribute('aria-valuenow', '43')
})

it('ticks a task off and puts it back', async () => {
  await renderTodo()
  fireEvent.click(screen.getByRole('button', { name: 'Mark done: Plan the seating' }))
  expect(await screen.findByRole('heading', { name: 'Done · 4' })).toBeInTheDocument()
  expect(section(/^Done/).getAllByRole('button')[0]).toHaveAttribute(
    'aria-label',
    'Mark not done: Plan the seating',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Mark not done: Plan the seating' }))
  expect(await screen.findByRole('heading', { name: 'Done · 3' })).toBeInTheDocument()
})

it('adds a task at the end of the list', async () => {
  await renderTodo()
  fireEvent.click(screen.getByRole('button', { name: '+ Add task' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add task' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Say what needs doing.')
  fireEvent.change(screen.getByLabelText('New task'), { target: { value: 'Book the band' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add task' }))
  expect(await screen.findByRole('heading', { name: 'To do · 5' })).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Task added')
  expect(screen.queryByLabelText('New task')).not.toBeInTheDocument()
  const open = section(/^To do/).getAllByRole('button', { name: /^Mark done/ })
  expect(open.at(-1)).toHaveAttribute('aria-label', 'Mark done: Book the band')
})

it('renames and removes a task', async () => {
  await renderTodo()
  fireEvent.click(screen.getByRole('button', { name: 'Buy wedding shoes' }))
  fireEvent.change(screen.getByLabelText('Task'), { target: { value: 'Buy comfy shoes' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('button', { name: 'Buy comfy shoes' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Buy comfy shoes' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  expect(await screen.findByRole('heading', { name: 'To do · 3' })).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Task removed')
})

it('starts with an empty list', async () => {
  await renderTodo('empty')
  expect(screen.getByText('Nothing on the list yet')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument()
})

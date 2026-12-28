import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { WeddingTodoScreen } from '../screens/wedding-todo.screen'
import { WeddingStore, type WeddingStart } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  stubDesktopWindow()
})
afterEach(() => vi.unstubAllGlobals())

const renderTodo = async (start: WeddingStart = 'sample') => {
  render(
    <WeddingStore start={start}>
      <WeddingTodoScreen />
    </WeddingStore>,
  )
  await screen.findByRole('heading', { name: 'To-do', level: 1 })
}

it('shows To do and Done side by side, with the add line always there', async () => {
  await renderTodo()
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  expect(screen.getByRole('region', { name: 'To do · 4' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Done · 3' })).toBeInTheDocument()
  expect(screen.getByText(/of 7 done/)).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'New task' })).not.toHaveFocus()
})

it('adds a task and empties the add line', async () => {
  await renderTodo()
  fireEvent.change(screen.getByRole('textbox', { name: 'New task' }), {
    target: { value: 'Book the florist' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Add task' }))
  const open = await screen.findByRole('region', { name: 'To do · 5' })
  expect(within(open).getByText('Book the florist')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'New task' })).toHaveValue('')
})

it('ticks a task into Done', async () => {
  await renderTodo()
  const open = screen.getByRole('region', { name: 'To do · 4' })
  fireEvent.click(within(open).getAllByRole('button', { name: /^Mark done:/ })[0]!)
  expect(await screen.findByRole('region', { name: 'Done · 4' })).toBeInTheDocument()
})

it('says the list is empty for a new planner', async () => {
  await renderTodo('empty')
  expect(screen.getByText('Nothing on the list yet')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'New task' })).toBeInTheDocument()
})

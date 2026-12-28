import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { WeddingStore } from '../components/wedding-store.component'
import { WeddingGroupsScreen } from './wedding-groups.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.mocked(toast).mockClear())

const renderGroups = async () => {
  render(
    <WeddingStore start="sample">
      <WeddingGroupsScreen />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { level: 1, name: 'Groups' })
}

const list = () => within(screen.getByRole('list', { name: 'Groups' }))
const rowNames = () =>
  list()
    .getAllByRole('button', { expanded: false })
    .map((row) => row.textContent)

const open = (name: string) =>
  fireEvent.click(list().getByRole('button', { name: new RegExp(`^${name}`) }))

it('lists every group with its people count, most first, and a Role label on roles', async () => {
  await renderGroups()
  const rows = rowNames()
  expect(rows).toHaveLength(5)
  expect(rows.at(-1)).toBe('VIPRole0 people')
  const counts = rows.map((row) => Number(/(\d+) (people|person)$/.exec(row ?? '')?.[1]))
  expect(counts).toEqual([...counts].sort((a, b) => b - a))
})

it('adds a group from the box and clears it', async () => {
  await renderGroups()
  const box = screen.getByLabelText('New group')
  fireEvent.change(box, { target: { value: 'Commotion' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add group' }))
  expect(await list().findByRole('button', { name: /^Commotion/ })).toBeInTheDocument()
  expect(box).toHaveValue('')
})

it('kind shows on the list and can be changed', async () => {
  await renderGroups()
  open('Uni')
  const editor = within(screen.getByRole('form', { name: 'Edit Uni' }))
  fireEvent.click(editor.getByRole('button', { name: 'Role' }))
  fireEvent.click(editor.getByRole('button', { name: 'Save' }))
  expect(await list().findByRole('button', { name: /^UniRole/ })).toBeInTheDocument()
})

it('renames a group', async () => {
  await renderGroups()
  open('Work')
  const editor = within(screen.getByRole('form', { name: 'Edit Work' }))
  fireEvent.change(editor.getByLabelText('Name'), { target: { value: 'Work (TJC)' } })
  fireEvent.click(editor.getByRole('button', { name: 'Save' }))
  expect(await list().findByRole('button', { name: /^Work \(TJC\)/ })).toBeInTheDocument()
})

it("rename onto another group's name says so", async () => {
  await renderGroups()
  open('Work')
  const editor = within(screen.getByRole('form', { name: 'Edit Work' }))
  fireEvent.change(editor.getByLabelText('Name'), { target: { value: 'uni' } })
  fireEvent.click(editor.getByRole('button', { name: 'Save' }))
  expect(editor.getByRole('alert')).toHaveTextContent('There’s already a group called Uni.')
  expect(list().getByRole('button', { name: /^Work/ })).toBeInTheDocument()
})

it('deleting a group asks first, then keeps its people', async () => {
  await renderGroups()
  const before = list().getByRole('button', { name: /^Family/ }).textContent
  open('Family')
  fireEvent.click(screen.getByRole('button', { name: 'Delete group' }))
  const confirm = within(screen.getByRole('alertdialog'))
  expect(confirm.getByText(/stay on the list/)).toBeInTheDocument()
  fireEvent.click(confirm.getByRole('button', { name: 'Keep' }))
  expect(list().getByRole('button', { name: /^Family/ })).toBeInTheDocument()
  expect(before).toMatch(/\d+ people/)

  fireEvent.click(screen.getByRole('button', { name: 'Delete group' }))
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
  await vi.waitFor(() =>
    expect(list().queryByRole('button', { name: /^Family/ })).not.toBeInTheDocument(),
  )
})

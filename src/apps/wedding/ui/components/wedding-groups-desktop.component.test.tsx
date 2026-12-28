import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { WeddingGroupsScreen } from '../screens/wedding-groups.screen'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeEach(() => {
  vi.mocked(toast).mockClear()
  stubDesktopWindow()
})
afterEach(() => vi.unstubAllGlobals())

describe('WeddingGroupsDesktop', () => {
  it('Groups: rename, change kind and delete from the panel', async () => {
    render(
      <WeddingStore start="sample">
        <WeddingGroupsScreen />
      </WeddingStore>,
    )
    await screen.findByRole('heading', { level: 1, name: 'Groups' })
    const table = screen.getByRole('table', { name: 'Groups' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Group', 'Kind', 'People'])

    fireEvent.click(within(table).getByRole('button', { name: 'Work' }))
    const editor = screen.getByRole('form', { name: 'Edit Work' })
    fireEvent.change(within(editor).getByLabelText('Name'), { target: { value: 'Office' } })
    fireEvent.click(within(editor).getByRole('button', { name: 'Role' }))
    fireEvent.click(within(editor).getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Group saved'))
    const office = within(table).getByRole('button', { name: 'Office' }).closest('tr')!
    expect(office).toHaveTextContent('Role')

    fireEvent.click(within(table).getByRole('button', { name: 'Office' }))
    const again = screen.getByRole('form', { name: 'Edit Office' })
    fireEvent.click(within(again).getByRole('button', { name: 'Delete group' }))
    fireEvent.click(within(again).getByRole('button', { name: 'Delete' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Deleted Office'))
    expect(within(table).queryByRole('button', { name: 'Office' })).not.toBeInTheDocument()
  })
})

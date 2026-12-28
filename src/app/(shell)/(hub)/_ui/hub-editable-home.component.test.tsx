import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useHubWidget } from '@/lib/hub-widgets/hub-widget.provider'
import { Toaster } from '@/lib/ui/toast'
import { HubEditableHome } from './hub-editable-home.component'
import type { WidgetInfo } from './hub-layout'
import type { StartingPlacement } from './hub-starting-layout'
import type { SaveHubWidgets } from './use-hub-layout.hook'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

const PickEvent = () => {
  const { setOptions } = useHubWidget()
  return (
    <button type="button" onClick={() => setOptions({ eventId: 'trip' })}>
      Trip
    </button>
  )
}

const widgets: WidgetInfo[] = [
  { id: 'a.one', name: 'One', description: '', group: 'numbers', sizes: ['small', 'medium'] },
  { id: 'b.two', name: 'Two', description: '', group: 'graphs', sizes: ['full'] },
  { id: 'c.three', name: 'Three', description: '', group: 'apps', sizes: ['small'] },
]
const starting: StartingPlacement[] = [
  { id: 'a.one', size: 'small' },
  { id: 'b.two', size: 'full', isLaptopOnly: true },
  { id: 'c.three', size: 'small' },
]
const drawn = {
  'a.one': { body: <a href="/one">One body</a>, settings: <PickEvent /> },
  'b.two': { body: <p>Two body</p>, settings: null },
  'c.three': { body: <p>Three body</p>, settings: null },
}

const saves = vi.fn<SaveHubWidgets>()
beforeEach(() => saves.mockReset().mockResolvedValue({ ok: true, value: null }))

const setup = (props: Partial<Parameters<typeof HubEditableHome>[0]> = {}) =>
  render(
    <>
      <HubEditableHome
        name="Sam"
        partner="Alex"
        screen="laptop"
        saved={null}
        starting={starting}
        widgets={widgets}
        drawn={drawn}
        save={saves}
        {...props}
      />
      <Toaster />
    </>,
  )
const shown = () =>
  within(screen.getByRole('list', { name: 'Widgets' }))
    .getAllByRole('listitem')
    .map((item) => item.getAttribute('data-widget'))
const edit = () => userEvent.click(screen.getAllByRole('button', { name: 'Edit home' })[0]!)
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const lastSaved = () => saves.mock.calls.at(-1)?.[1]

describe('HubEditableHome', () => {
  it('shows the starting page with nothing to edit until asked', () => {
    setup()
    expect(shown()).toEqual(['a.one', 'b.two', 'c.three'])
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
    expect(saves).not.toHaveBeenCalled()
  })

  it('moves a widget by button, says where it went and keeps the focus on it', async () => {
    setup()
    await edit()
    await press('Move Three earlier')
    expect(shown()).toEqual(['a.one', 'c.three', 'b.two'])
    expect(screen.getByRole('button', { name: 'Move Three earlier' })).toHaveFocus()
    expect(screen.getByText('Three is now 2 of 3.')).toBeInTheDocument()
    await press('Move Three earlier')
    // At the front that button is off, so the focus goes to its neighbour.
    expect(screen.getByRole('button', { name: 'Move Three later' })).toHaveFocus()
    expect(lastSaved()?.map((item) => item.id)).toEqual(['c.three', 'a.one', 'b.two'])
  })

  it('removes a widget and brings it back with Undo', async () => {
    setup()
    await edit()
    await press('Remove Two')
    expect(shown()).toEqual(['a.one', 'c.three'])
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(shown()).toEqual(['a.one', 'b.two', 'c.three']))
  })

  it('resizes, and resets to the starting page', async () => {
    setup({ saved: [{ id: 'a.one', size: 'small' }] })
    await edit()
    await press(/Change the size of One/)
    expect(lastSaved()).toEqual([{ id: 'a.one', size: 'medium' }])
    await press('Reset')
    expect(lastSaved()).toBeNull()
    expect(shown()).toEqual(['a.one', 'b.two', 'c.three'])
  })

  it('adds a widget at the end and holds its place until it is drawn', async () => {
    setup({ saved: [], drawn: {} })
    expect(screen.getByText(/Nothing here yet/)).toBeInTheDocument()
    await edit()
    await press('Add widget')
    await press(/^Two/)
    expect(lastSaved()).toEqual([{ id: 'b.two', size: 'full' }])
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('status', { name: 'Loading Two' })).toBeInTheDocument()
  })

  it('sets a widget up from its own settings', async () => {
    setup()
    await edit()
    await press('Set up One')
    await press('Trip')
    expect(lastSaved()?.[0]).toEqual({ id: 'a.one', size: 'small', options: { eventId: 'trip' } })
  })

  it('saves a phone’s page without the cards only a laptop has', async () => {
    setup({ screen: 'phone' })
    await edit()
    expect(shown()).toEqual(['a.one', 'c.three'])
    await press('Move Three earlier')
    expect(saves).toHaveBeenLastCalledWith('phone', [
      { id: 'c.three', size: 'small' },
      { id: 'a.one', size: 'small' },
    ])
  })

  it('reorders by dragging and saves once, when dropped', async () => {
    setup()
    await edit()
    const [one, , three] = screen
      .getAllByRole('listitem')
      .filter((item) => item.hasAttribute('data-widget'))
    const dataTransfer = { effectAllowed: '' }
    fireEvent.dragStart(three!, { dataTransfer })
    fireEvent.dragOver(one!, { dataTransfer })
    expect(shown()).toEqual(['c.three', 'a.one', 'b.two'])
    expect(saves).not.toHaveBeenCalled()
    await act(async () => {
      fireEvent.dragEnd(three!, { dataTransfer })
    })
    expect(saves).toHaveBeenCalledOnce()
  })

  it('goes back to normal with Done', async () => {
    setup()
    await edit()
    await press('Done')
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
  })
})

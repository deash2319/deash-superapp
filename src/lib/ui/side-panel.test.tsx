import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SidePanel } from './side-panel'

const props = {
  title: 'Dinner',
  focusKey: 'a',
  onClose: vi.fn(),
  askingAbout: null,
  onKeepEditing: vi.fn(),
  onDiscard: vi.fn(),
}

beforeEach(() => vi.clearAllMocks())

describe('SidePanel', () => {
  it('opens with focus on its heading, and closes', () => {
    render(
      <SidePanel {...props}>
        <p>Form</p>
      </SidePanel>,
    )
    expect(screen.getByRole('region', { name: 'Dinner' })).toHaveTextContent('Form')
    expect(screen.getByRole('heading', { name: 'Dinner' })).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(props.onClose).toHaveBeenCalled()
  })

  it('moves focus to the heading again when it holds another row', () => {
    const { rerender } = render(
      <SidePanel {...props}>
        <input aria-label="Title" />
      </SidePanel>,
    )
    screen.getByLabelText('Title').focus()
    rerender(
      <SidePanel {...props} title="Lunch" focusKey="b">
        <input aria-label="Title" />
      </SidePanel>,
    )
    expect(screen.getByRole('heading', { name: 'Lunch' })).toHaveFocus()
  })

  it('asks before dropping unsaved changes', () => {
    render(
      <SidePanel {...props} askingAbout="Dinner">
        <p>Form</p>
      </SidePanel>,
    )
    expect(screen.getByRole('alertdialog')).toHaveTextContent('You have unsaved changes to Dinner.')
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(props.onKeepEditing).toHaveBeenCalled()
    expect(props.onDiscard).toHaveBeenCalled()
  })

  it('closes on Escape only where the app asks for it, and never over an open sheet', () => {
    const { rerender } = render(
      <SidePanel {...props}>
        <p>Form</p>
      </SidePanel>,
    )
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(props.onClose).not.toHaveBeenCalled()

    rerender(
      <>
        <SidePanel {...props} closesOnEscape>
          <p>Form</p>
        </SidePanel>
        <div role="dialog" />
      </>,
    )
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(props.onClose).not.toHaveBeenCalled()

    rerender(
      <SidePanel {...props} closesOnEscape>
        <p>Form</p>
      </SidePanel>,
    )
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(props.onClose).toHaveBeenCalledOnce()
  })

  it('leaves an Escape alone that something else already used', () => {
    render(
      <SidePanel {...props} closesOnEscape>
        <input aria-label="Title" onKeyDown={(event) => event.preventDefault()} />
      </SidePanel>,
    )
    fireEvent.keyDown(screen.getByLabelText('Title'), { key: 'Escape' })
    expect(props.onClose).not.toHaveBeenCalled()
  })
})

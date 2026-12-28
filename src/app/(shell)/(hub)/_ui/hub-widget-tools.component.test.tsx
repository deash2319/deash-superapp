import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { HubWidgetTools } from './hub-widget-tools.component'

const handlers = () => ({
  onMove: vi.fn(),
  onResize: vi.fn(),
  onSettings: vi.fn(),
  onRemove: vi.fn(),
})

it('names every button after its widget, and each does its own job', async () => {
  const on = handlers()
  render(
    <HubWidgetTools
      name="Ask"
      size="full"
      isFirst={false}
      isLast={false}
      canResize
      hasSettings
      {...on}
    />,
  )
  for (const name of [
    'Move Ask earlier',
    'Move Ask later',
    'Change the size of Ask, now full width',
    'Set up Ask',
    'Remove Ask',
  ]) {
    await userEvent.click(screen.getByRole('button', { name }))
  }
  expect(on.onMove.mock.calls).toEqual([[-1], [1]])
  expect(on.onResize).toHaveBeenCalledOnce()
  expect(on.onSettings).toHaveBeenCalledOnce()
  expect(on.onRemove).toHaveBeenCalledOnce()
})

it('offers only what this widget can do from where it is', () => {
  render(
    <HubWidgetTools
      name="Ask"
      size="full"
      isFirst
      isLast
      canResize={false}
      hasSettings={false}
      {...handlers()}
    />,
  )
  expect(screen.getByRole('button', { name: 'Move Ask earlier' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Move Ask later' })).toBeDisabled()
  expect(screen.getAllByRole('button')).toHaveLength(3)
})

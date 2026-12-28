import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { HubWidgetProvider, useHubWidget } from './hub-widget.provider'

const Toggle = () => {
  const { options, setOptions } = useHubWidget()
  return (
    <button type="button" onClick={() => setOptions({ isOn: true })}>
      {options.isOn ? 'On' : 'Off'}
    </button>
  )
}

it('hands a widget its options and how to change them', async () => {
  const setOptions = vi.fn()
  render(
    <HubWidgetProvider value={{ options: { isOn: true }, setOptions, openSettings: vi.fn() }}>
      <Toggle />
    </HubWidgetProvider>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'On' }))
  expect(setOptions).toHaveBeenCalledWith({ isOn: true })
})

it('has nothing set when a widget is drawn outside a page', async () => {
  render(<Toggle />)
  await userEvent.click(screen.getByRole('button', { name: 'Off' }))
  expect(screen.getByRole('button', { name: 'Off' })).toBeInTheDocument()
})

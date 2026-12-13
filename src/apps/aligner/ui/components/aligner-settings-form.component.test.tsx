import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AlignerSettingsForm } from './aligner-settings-form.component'

const initial = {
  startedAt: new Date(2026, 9, 1, 9, 0),
  trayStartedAt: new Date(2026, 11, 9, 21, 0),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const renderForm = () => {
  const onSave = vi.fn()
  render(<AlignerSettingsForm initial={initial} submitLabel="Save settings" onSave={onSave} />)
  return onSave
}

it('starts from the values it is given', () => {
  renderForm()
  expect(screen.getByLabelText('Treatment started')).toHaveValue('2026-10-01T09:00')
  expect(screen.getByLabelText('Total trays')).toHaveValue(23)
  expect(screen.getByLabelText('Daily goal (hours)')).toHaveValue(22)
})

it('saves the numbers and dates as entered', () => {
  const onSave = renderForm()
  fireEvent.change(screen.getByLabelText('Extra days on this tray'), { target: { value: '2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(onSave).toHaveBeenCalledWith({ ...initial, extraDays: 2 })
})

it('explains what is wrong and saves nothing', () => {
  const onSave = renderForm()
  fireEvent.change(screen.getByLabelText('Current tray'), { target: { value: '30' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(screen.getByRole('alert')).toHaveTextContent('The current tray cannot be past the total.')
  expect(onSave).not.toHaveBeenCalled()
})

it('clears the message once the values are fixed', () => {
  renderForm()
  fireEvent.change(screen.getByLabelText('Current tray'), { target: { value: '30' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  fireEvent.change(screen.getByLabelText('Current tray'), { target: { value: '10' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

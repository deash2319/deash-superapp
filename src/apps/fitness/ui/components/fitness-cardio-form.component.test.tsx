import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toDayKey } from '../../domain/fitness-day.entity'
import { CardioForm } from './fitness-cardio-form.component'

const onSave = vi.fn()

beforeEach(() => onSave.mockClear())

const pick = (activity: string) =>
  fireEvent.change(screen.getByLabelText('Activity'), { target: { value: activity } })
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const save = () => fireEvent.submit(screen.getByRole('form', { name: 'Cardio' }))

describe('CardioForm', () => {
  beforeEach(() => {
    render(<CardioForm initialActivity="run" isBusy={false} onSave={onSave} />)
  })

  it('asks for what the activity is measured in', () => {
    expect(screen.getByLabelText('Distance (km)')).toBeInTheDocument()
    expect(screen.queryByText(/Time spent dancing/)).not.toBeInTheDocument()
    pick('swim')
    expect(screen.getByLabelText('Distance (m)')).toBeInTheDocument()
    pick('hiit')
    expect(screen.queryByLabelText(/Distance/)).not.toBeInTheDocument()
    pick('dance')
    expect(screen.queryByLabelText(/Distance/)).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'What kind' })).toBeInTheDocument()
  })

  it('saves a run in metres and seconds', () => {
    type('Minutes', '25')
    type('Distance (km)', '5.2')
    fireEvent.click(screen.getByRole('radio', { name: 'Hard' }))
    save()
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        activity: 'run',
        durationSeconds: 1500,
        distanceMeters: 5200,
        intensity: 'hard',
        danceStyle: null,
        activePercent: null,
      }),
    )
  })

  it('takes swim distance in metres', () => {
    pick('swim')
    type('Minutes', '30')
    type('Distance (m)', '1200')
    save()
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ activity: 'swim', distanceMeters: 1200 })
  })

  it('starts the share of dancing from the kind of session, and lets it change', () => {
    pick('dance')
    expect(screen.getByLabelText('Time spent dancing (%)')).toHaveValue('60')
    fireEvent.click(screen.getByRole('radio', { name: 'Cypher' }))
    expect(screen.getByLabelText('Time spent dancing (%)')).toHaveValue('30')
    fireEvent.click(screen.getByRole('button', { name: 'More time spent dancing (%)' }))
    type('Minutes', '90')
    save()
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      activity: 'dance',
      distanceMeters: null,
      danceStyle: 'cypher',
      activePercent: 40,
    })
  })

  it('asks how much of a basketball session was spent moving', () => {
    pick('basketball')
    expect(screen.queryByLabelText(/Distance/)).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'What kind' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Time spent moving (%)')).toHaveValue('60')
    expect(screen.getByRole('group', { name: 'Intensity while moving' })).toBeInTheDocument()
    type('Minutes', '240')
    save()
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      activity: 'basketball',
      danceStyle: null,
      activePercent: 60,
    })
  })

  it('starts Other at all the time, and asks nothing of HIIT', () => {
    pick('other')
    expect(screen.getByLabelText('Time spent moving (%)')).toHaveValue('100')
    pick('hiit')
    expect(screen.queryByLabelText(/Time spent/)).not.toBeInTheDocument()
  })

  it('does not save when the share of dancing is stepped', () => {
    pick('dance')
    type('Minutes', '60')
    fireEvent.click(screen.getByRole('button', { name: 'More time spent dancing (%)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Less time spent dancing (%)' }))
    expect(onSave).not.toHaveBeenCalled()
  })

  it('saves a past day at the time it finished', () => {
    type('Minutes', '25')
    type('Distance (km)', '5')
    type('Date', '2026-01-05')
    type('Finished at', '07:30')
    save()
    expect(onSave.mock.calls[0]?.[0].endedAt).toEqual(new Date(2026, 0, 5, 7, 30))
  })

  it('refuses a time still to come', async () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    type('Minutes', '25')
    type('Distance (km)', '5')
    type('Date', toDayKey(tomorrow))
    save()
    expect(await screen.findByRole('alert')).toHaveTextContent('still to come')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('asks for minutes, then for a distance', async () => {
    save()
    expect(await screen.findByRole('alert')).toHaveTextContent('at least one minute')
    type('Minutes', '25')
    save()
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the distance')
    expect(onSave).not.toHaveBeenCalled()
  })
})

it('opens on a session to change, keeping its exact finish until that is touched', () => {
  const endedAt = new Date(2026, 0, 5, 19, 5, 40)
  const onChange = vi.fn()
  render(
    <CardioForm
      initialActivity="dance"
      initial={{
        activity: 'dance',
        durationSeconds: 5400,
        distanceMeters: null,
        avgHeartRate: 140,
        intensity: 'hard',
        danceStyle: 'cypher',
        activePercent: 40,
        note: 'Friday',
        endedAt,
      }}
      saveLabel="Save changes"
      isBusy={false}
      onSave={onSave}
      onChange={onChange}
    />,
  )
  expect(screen.getByLabelText('Minutes')).toHaveValue('90')
  expect(screen.getByRole('radio', { name: 'Cypher' })).toBeChecked()
  expect(screen.getByLabelText('Time spent dancing (%)')).toHaveValue('40')
  expect(onChange).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('radio', { name: 'Easy' }))
  expect(onChange).toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(onSave.mock.calls[0]?.[0]).toMatchObject({
    durationSeconds: 5400,
    avgHeartRate: 140,
    intensity: 'easy',
    activePercent: 40,
    note: 'Friday',
    endedAt,
  })
})

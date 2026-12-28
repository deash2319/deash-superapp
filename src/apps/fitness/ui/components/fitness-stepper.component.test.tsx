import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Stepper } from './fitness-stepper.component'

const Harness = ({ start = 60, whole = false }: { start?: number; whole?: boolean }) => {
  const [value, setValue] = useState(start)
  return (
    <>
      <Stepper
        label="Weight"
        value={value}
        step={2.5}
        max={100}
        whole={whole}
        onChange={setValue}
      />
      <output>{value}</output>
    </>
  )
}

describe('Stepper', () => {
  it('steps up and down by the step', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'More weight' }))
    fireEvent.click(screen.getByRole('button', { name: 'More weight' }))
    expect(screen.getByLabelText('Weight')).toHaveValue('65')
    fireEvent.click(screen.getByRole('button', { name: 'Less weight' }))
    expect(screen.getByLabelText('Weight')).toHaveValue('62.5')
  })

  it('stays within its limits', () => {
    render(<Harness start={1} />)
    fireEvent.click(screen.getByRole('button', { name: 'Less weight' }))
    expect(screen.getByLabelText('Weight')).toHaveValue('0')
  })

  it('takes a typed number', () => {
    render(<Harness />)
    fireEvent.change(screen.getByLabelText('Weight'), { target: { value: '72.5' } })
    expect(screen.getByLabelText('Weight')).toHaveValue('72.5')
  })

  it.each(['62.5', '62,5'])('takes %s typed one key at a time', async (typed) => {
    const user = userEvent.setup()
    render(<Harness />)
    const field = screen.getByLabelText('Weight')
    await user.clear(field)
    await user.type(field, typed)
    expect(field).toHaveValue(typed)
    await user.tab()
    expect(field).toHaveValue('62.5')
    expect(screen.getByRole('status')).toHaveTextContent('62.5')
  })

  it('shows the number it kept once the field is left', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const field = screen.getByLabelText('Weight')
    await user.clear(field)
    await user.type(field, '900')
    await user.tab()
    expect(field).toHaveValue('100')
    await user.clear(field)
    await user.tab()
    expect(field).toHaveValue('100')
  })

  it('keeps only whole numbers for reps', async () => {
    const user = userEvent.setup()
    render(<Harness whole />)
    const field = screen.getByLabelText('Weight')
    await user.clear(field)
    await user.type(field, '8.4')
    await user.tab()
    expect(field).toHaveValue('8')
  })
})

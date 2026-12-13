import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Stepper } from './fitness-stepper.component'

const Harness = ({ start = 60 }: { start?: number }) => {
  const [value, setValue] = useState(start)
  return <Stepper label="Weight" value={value} step={2.5} min={0} max={100} onChange={setValue} />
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
})

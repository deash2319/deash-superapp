import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MoneyField, MoneyFormError } from './money-form.component'

describe('MoneyField', () => {
  it('labels the field inside it', () => {
    render(
      <MoneyField label="Amount">
        <input />
      </MoneyField>,
    )
    expect(screen.getByLabelText('Amount')).toBeInTheDocument()
  })
})

describe('MoneyFormError', () => {
  it('reads the problem out', () => {
    render(<MoneyFormError message="Say what it was." />)
    expect(screen.getByRole('alert')).toHaveTextContent('Say what it was.')
  })

  it('shows nothing when the form is fine', () => {
    render(<MoneyFormError message="" />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

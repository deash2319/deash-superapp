import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { MoneyOptionRow } from './money-option-row.component'

it('says what it is, and opens to its field', async () => {
  const user = userEvent.setup()
  render(
    <MoneyOptionRow label="Date" value="Today">
      <input aria-label="Date" />
    </MoneyOptionRow>,
  )
  const row = screen.getByRole('button', { name: 'Date Today' })
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  await user.click(row)
  expect(row).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByRole('textbox', { name: 'Date' })).toBeVisible()
  await user.click(row)
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { MoneyMonthSwitcher } from './money-month-switcher.component'
import { MoneyStore } from './money-store.component'

const today = new Date(2026, 11, 20, 12)

it('goes back a month and stops at the current one', async () => {
  const user = userEvent.setup()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyMonthSwitcher />
    </MoneyStore>,
  )
  expect(await screen.findByText('December')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()

  await user.click(screen.getByRole('button', { name: 'Previous month' }))
  expect(await screen.findByText('November')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled()

  await user.click(screen.getByRole('button', { name: 'Next month' }))
  expect(await screen.findByText('December')).toBeInTheDocument()
})

it('is the heading of a list when it says how the month shows', async () => {
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyMonthSwitcher viewWords="by day" />
    </MoneyStore>,
  )
  expect(
    await screen.findByRole('heading', { level: 2, name: 'December by day' }),
  ).toBeInTheDocument()
})

import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MacrosCalorieBar } from './macros-calorie-bar.component'

it('shows what was eaten with the burnt part on top, against the target', () => {
  render(<MacrosCalorieBar eaten={2000} burned={400} target={2000} />)
  const meter = screen.getByRole('meter', { name: 'Calories after exercise' })
  expect(meter).toHaveAttribute('aria-valuenow', '1600')
  expect(meter).toHaveAttribute('aria-valuetext', '1,600 of 2,000 kcal after exercise')
  expect(screen.getByTestId('burned')).toHaveStyle({ left: '64%', width: '16%' })
  expect(
    screen.getByText('2,000 eaten · 400 burnt at the gym · 1,600 of 2,000'),
  ).toBeInTheDocument()
})

it('is a plain bar on a day without exercise', () => {
  render(<MacrosCalorieBar eaten={1200} burned={0} target={2000} />)
  expect(screen.queryByTestId('burned')).not.toBeInTheDocument()
  expect(screen.getByText('1,200 of 2,000 kcal')).toBeInTheDocument()
})

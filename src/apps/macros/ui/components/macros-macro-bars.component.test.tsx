import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MacrosMacroBars } from './macros-macro-bars.component'

const targets = { calories: 2200, proteinG: 130, carbsG: 250, fatG: 70 }

it('shows each macro against its target', () => {
  render(
    <MacrosMacroBars
      totals={{ calories: 1430, proteinG: 43.4, carbsG: 205, fatG: 49 }}
      targets={targets}
    />,
  )
  expect(screen.getByRole('progressbar', { name: 'Protein' })).toHaveAttribute(
    'aria-valuenow',
    '43',
  )
  expect(screen.getByRole('progressbar', { name: 'Carbs' })).toHaveAttribute('aria-valuemax', '250')
  expect(screen.getByText('49 / 70 g')).toBeInTheDocument()
})

it('stops a bar at full when a macro goes over', () => {
  render(
    <MacrosMacroBars
      totals={{ calories: 0, proteinG: 0, carbsG: 0, fatG: 140 }}
      targets={targets}
    />,
  )
  const fill = screen.getByRole('progressbar', { name: 'Fat' }).firstElementChild as HTMLElement
  expect(fill.style.width).toBe('100%')
})

it('copes with a target of zero', () => {
  render(
    <MacrosMacroBars
      totals={{ calories: 0, proteinG: 10, carbsG: 0, fatG: 0 }}
      targets={{ ...targets, proteinG: 0 }}
    />,
  )
  const fill = screen.getByRole('progressbar', { name: 'Protein' }).firstElementChild as HTMLElement
  expect(fill.style.width).toBe('0%')
})

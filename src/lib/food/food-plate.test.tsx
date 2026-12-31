import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { FoodLookPart } from './food-look'
import { FoodIcon, foodReach } from './food-plate'

const part = (
  kind: FoodLookPart['kind'],
  servedIn: FoodLookPart['servedIn'],
  grams: number | null = 100,
): FoodLookPart => ({ kind, servedIn, grams })

const draw = (parts: FoodLookPart[] | null) => {
  const { container } = render(<FoodIcon parts={parts} size={50} />)
  return {
    shape: container.querySelector('[data-food]')?.getAttribute('data-food'),
    html: container.innerHTML,
  }
}

it('draws all food on the same plate, and a drink as a glass', () => {
  expect(draw([part('carbs', 'plate')]).shape).toBe('plate')
  expect(draw([part('carbs', 'plate'), part('plain', 'plate')]).html).not.toContain('--food-plain')
  expect(draw([part('dairy', 'cup'), part('plain', 'cup')]).shape).toBe('cup')
})

it('colours only by kind, and puts a drink beside the plate', () => {
  const { shape, html } = draw([
    part('carbs', 'plate'),
    part('protein', 'plate'),
    part('dairy', 'cup'),
  ])
  expect(shape).toBe('plate')
  for (const kind of ['carbs', 'protein', 'dairy']) expect(html).toContain(`var(--food-${kind})`)
})

it('shows clear soup on its own, so the plate isn’t empty', () => {
  const { shape, html } = draw([part('plain', 'plate')])
  expect(shape).toBe('plate')
  expect(html).toContain('var(--food-plain)')
})

it('says how far a drawing reaches to the right: a glass stands beside the plate', () => {
  expect(foodReach([part('carbs', 'plate')])).toBe(1)
  expect(foodReach([part('dairy', 'cup')])).toBe(1)
  expect(foodReach(null)).toBe(1)
  expect(foodReach([part('carbs', 'plate'), part('dairy', 'cup')])).toBeGreaterThan(1.3)
})

it('shows a question mark when nobody recorded the parts', () => {
  expect(draw(null).shape).toBe('unknown')
  expect(draw([]).shape).toBe('unknown')
})

it('draws a glass of water without a broken number', () => {
  const { html } = draw([part('plain', 'cup', null)])
  expect(html).not.toContain('NaN')
  expect(html).toContain('var(--food-plain)')
})

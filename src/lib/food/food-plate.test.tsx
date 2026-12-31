import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { FoodLookPart } from './food-look'
import { FoodIcon } from './food-plate'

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

it('draws a plate, a bowl or a glass', () => {
  expect(draw([part('carbs', 'plate')]).shape).toBe('plate')
  expect(draw([part('carbs', 'bowl'), part('plain', 'bowl')]).shape).toBe('bowl')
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

it('shows a question mark when nobody recorded the parts', () => {
  expect(draw(null).shape).toBe('unknown')
  expect(draw([]).shape).toBe('unknown')
})

it('draws a glass of water without a broken number', () => {
  const { html } = draw([part('plain', 'cup', null)])
  expect(html).not.toContain('NaN')
  expect(html).toContain('var(--food-plain)')
})

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { FoodPart } from '../../domain/macros-food-part.entity'
import { arePickedKinds, MacrosFoodKinds, MacrosFoodParts } from './macros-food-parts.component'

const RICE: FoodPart = {
  name: 'Rice',
  kind: 'carbs',
  servedIn: 'plate',
  grams: 200,
  calories: 260,
}
const MILK: FoodPart = {
  name: 'Condensed milk',
  kind: 'dairy',
  servedIn: 'cup',
  grams: 30,
  calories: 90,
}

/** Keeps the parts as a sheet would, and shows them so a test can read them. */
const Host = ({ start, isManual = false }: { start: FoodPart[]; isManual?: boolean }) => {
  const [parts, setParts] = useState(start)
  const Editor = isManual ? MacrosFoodKinds : MacrosFoodParts
  return (
    <>
      <Editor parts={parts} onChange={setParts} />
      <output>{parts.map((part) => `${part.kind}/${part.servedIn}`).join(' ')}</output>
    </>
  )
}
const kept = () => screen.getByRole('status').textContent

describe('MacrosFoodParts', () => {
  it('lists each part with its weight, kind and calories, for the share eaten', () => {
    render(<MacrosFoodParts parts={[RICE, MILK]} onChange={() => {}} factor={0.5} />)
    const rows = within(screen.getByRole('list', { name: 'What it was made of' })).getAllByRole(
      'button',
    )
    expect(rows[0]).toHaveTextContent('Riceabout 100 g · Rice, noodles, bread130')
    expect(rows[1]).toHaveTextContent('about 15 ml, drink · Milk, cheese, yoghurt')
  })

  it('changes a part’s kind, and food into a drink and back, leaving the others alone', async () => {
    render(<Host start={[RICE, MILK]} />)
    await userEvent.click(screen.getByRole('button', { name: /Rice/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Vegetables' }))
    expect(screen.queryByRole('radio', { name: /Plate|Bowl/ })).not.toBeInTheDocument()
    const drink = screen.getByRole('switch', { name: 'This is a drink' })
    expect(drink).not.toBeChecked()
    await userEvent.click(drink)
    expect(kept()).toBe('vegetables/cup dairy/cup')
    await userEvent.click(drink)
    expect(kept()).toBe('vegetables/plate dairy/cup')
  })

  it('shows nothing for a meal with no parts', () => {
    const { container } = render(<MacrosFoodParts parts={[]} onChange={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('MacrosFoodKinds', () => {
  it('adds and removes kinds, and says whether it is a drink', async () => {
    render(<Host start={[]} isManual />)
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Fruit' }))
    await userEvent.click(screen.getByRole('button', { name: 'Vegetables' }))
    await userEvent.click(screen.getByRole('switch', { name: 'This is a drink' }))
    expect(kept()).toBe('fruit/cup vegetables/cup')
    await userEvent.click(screen.getByRole('button', { name: 'Fruit' }))
    expect(kept()).toBe('vegetables/cup')
  })
})

it('tells picked kinds from the parts of an estimate', () => {
  expect(arePickedKinds([])).toBe(true)
  expect(arePickedKinds([RICE])).toBe(false)
  expect(
    arePickedKinds([{ ...RICE, name: 'Rice, noodles, bread', grams: null, calories: null }]),
  ).toBe(true)
})

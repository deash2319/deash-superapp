import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Injury } from '../../domain/fitness-injury.entity'
import { InjuryChip } from './fitness-injury-chip.component'

const injury = (overrides: Partial<Injury>): Injury => ({
  id: 'i1',
  personId: 'p',
  area: 'shoulder',
  side: 'left',
  level: 'careful',
  note: '',
  startedOn: '2026-11-01',
  healedOn: null,
  ...overrides,
})

it('asks to go easy on a careful injury', () => {
  render(<InjuryChip exercise={{ loadedAreas: ['shoulder', 'elbow'] }} injuries={[injury({})]} />)
  expect(screen.getByText('Go easy: shoulder')).toBeInTheDocument()
})

it('says avoid when any touching injury says so', () => {
  render(
    <InjuryChip
      exercise={{ loadedAreas: ['shoulder', 'knee'] }}
      injuries={[injury({}), injury({ id: 'i2', area: 'knee', level: 'avoid' })]}
    />,
  )
  expect(screen.getByText('Avoid: knee')).toBeInTheDocument()
})

it('shows nothing when no injury touches the exercise', () => {
  const { container } = render(
    <InjuryChip exercise={{ loadedAreas: ['knee'] }} injuries={[injury({})]} />,
  )
  expect(container).toBeEmptyDOMElement()
})

it('ignores healed injuries', () => {
  const { container } = render(
    <InjuryChip
      exercise={{ loadedAreas: ['shoulder'] }}
      injuries={[injury({ healedOn: '2026-12-01' })]}
    />,
  )
  expect(container).toBeEmptyDOMElement()
})

import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { exerciseFromLibrary } from '../../domain/fitness-exercise.entity'
import { newLiftKeys, NewLiftsNote } from './fitness-new-lifts-note.component'

it('names the lifts a plan would add, and nothing when there are none', () => {
  const lifts = [exerciseFromLibrary('squat', 'a'), exerciseFromLibrary('dip', 'b')]
  const { container, rerender } = render(<NewLiftsNote lifts={lifts} />)
  expect(screen.getByText(/Back squat, Dip/)).toBeInTheDocument()
  rerender(<NewLiftsNote lifts={[]} />)
  expect(container).toBeEmptyDOMElement()
  expect(newLiftKeys(lifts)).toEqual([
    { id: 'a', libraryKey: 'squat' },
    { id: 'b', libraryKey: 'dip' },
  ])
})

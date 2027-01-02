import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { aBook, id } from '../../domain/nook-samples'
import { NookPile } from './nook-pile.component'

const pile = (count: number) =>
  Array.from({ length: count }, (_, at) => aBook({ id: id(at + 1), title: `Book ${at + 1}` }))

it('has the last one finished on top', () => {
  render(<NookPile books={pile(3)} />)
  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Book 3',
    'Book 2',
    'Book 1',
  ])
})

it('stops growing and says how many are under it', () => {
  render(<NookPile books={pile(12)} />)
  expect(screen.getAllByRole('link')).toHaveLength(7)
  expect(screen.getByText('and 5 more under these')).toBeInTheDocument()
})

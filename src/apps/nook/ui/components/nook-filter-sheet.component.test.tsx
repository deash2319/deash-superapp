import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NO_FILTER } from '../../domain/nook-library.entity'
import { aBook, id } from '../../domain/nook-samples'
import { NookFilterSheet } from './nook-filter-sheet.component'

const books = [aBook({ genre: 'Mystery', tags: ['cosy'] }), aBook({ id: id(2), genre: 'Mystery' })]
const open = (filter = NO_FILTER) => {
  const onChange = vi.fn()
  render(
    <NookFilterSheet
      books={books}
      filter={filter}
      count={1}
      onChange={onChange}
      isOpen
      onClose={vi.fn()}
    />,
  )
  return onChange
}
const pick = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

it('offers only genres and tags that are there', () => {
  const onChange = open()
  expect(
    [...screen.getByLabelText<HTMLSelectElement>('Genre').options].map((each) => each.text),
  ).toEqual(['Any genre', 'Mystery'])
  pick('Genre', 'Mystery')
  pick('Tag', 'cosy')
  pick('Format', 'kobo')
  pick('Rating', '8')
  expect(onChange.mock.calls.map(([filter]) => filter)).toEqual([
    { ...NO_FILTER, genre: 'Mystery' },
    { ...NO_FILTER, tag: 'cosy' },
    { ...NO_FILTER, format: 'kobo' },
    { ...NO_FILTER, atLeast: 8 },
  ])
  expect(screen.getByRole('button', { name: 'Show 1 book' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Clear filter' })).not.toBeInTheDocument()
})

it('clears', () => {
  const onChange = open({ ...NO_FILTER, tag: 'cosy' })
  fireEvent.click(screen.getByRole('button', { name: 'Clear filter' }))
  expect(onChange).toHaveBeenCalledWith(NO_FILTER)
})

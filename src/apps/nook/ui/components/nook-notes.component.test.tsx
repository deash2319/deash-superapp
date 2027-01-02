import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { useNookBook } from '../hooks/use-nook-book.hook'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookNotes } from './nook-notes.component'

const Probe = ({ id }: { id: string }) => {
  const found = useNookBook(id)
  return found && <NookNotes {...found} />
}

beforeEach(() => localStorage.clear())

it('lists notes with where they belong, and which are private', async () => {
  await renderNook(<Probe id={SAMPLE.reading} />)
  const notes = screen.getAllByRole('listitem').map((item) => item.textContent)
  expect(notes).toEqual([
    'Is the brother lying?Chapter 2, page 38',
    'That ending! I need to talk about it.Chapter 7Only you can see this',
    '“She counted the trees twice, and got a different sea each time.”Chapter 8, page 140',
  ])
})

it('opens a note to change it, or a new one', async () => {
  await renderNook(<Probe id={SAMPLE.reading} />)
  fireEvent.click(screen.getByRole('button', { name: /Is the brother lying/ }))
  expect(screen.getByRole('dialog', { name: 'Edit note' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add note' }))
  expect(screen.getByRole('dialog', { name: 'Add a note' })).toBeInTheDocument()
})

it('can lie along the page edge, by page number', async () => {
  await renderNook(<Probe id={SAMPLE.reading} />)
  fireEvent.click(screen.getByRole('button', { name: 'Notes along the page edge' }))
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('38Is the brother lying?')
  expect(screen.getByText('Page 1')).toBeInTheDocument()
})

it('only shows the other person’s', async () => {
  await renderNook(<Probe id={SAMPLE.theirs} />)
  expect(screen.getByRole('heading', { name: 'Sam’s notes' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Add note|At three/ })).not.toBeInTheDocument()
})

import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderNook } from '../nook-test-kit'
import { NookGoalSheet } from './nook-goal-sheet.component'

it('suggests a goal and saves another', async () => {
  const { app } = await renderNook(
    <NookGoalSheet year={2027} books={null} isOpen onClose={vi.fn()} />,
    { start: 'empty' },
  )
  const books = screen.getByLabelText('Books to finish')
  expect(books).toHaveValue('12')
  fireEvent.change(books, { target: { value: '0' } })
  expect(screen.getByRole('button', { name: 'Save goal' })).toBeDisabled()
  fireEvent.change(books, { target: { value: '20' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save goal' }))
  await waitFor(async () =>
    expect(await app.getOverview()).toMatchObject({
      value: { goals: [{ year: 2027, books: 20 }] },
    }),
  )
})

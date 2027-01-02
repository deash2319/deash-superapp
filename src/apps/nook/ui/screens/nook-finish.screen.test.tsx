import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { renderNook, SAMPLE, setSampleDay } from '../nook-test-kit'
import { NookFinishScreen } from './nook-finish.screen'

beforeAll(setSampleDay)
afterAll(() => vi.useRealTimers())

const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }))

it('finishes a book with a rating, then shows the pile', async () => {
  const { app, router } = await renderNook(<NookFinishScreen bookId={SAMPLE.reading} />)
  expect(screen.getByLabelText('Finished on')).toHaveValue('2027-06-15')
  fireEvent.change(screen.getByRole('slider', { name: 'Stars' }), { target: { value: '7' } })
  fireEvent.change(screen.getByLabelText('One line about it'), { target: { value: 'Salty.' } })
  fireEvent.click(screen.getByRole('switch', { name: 'Sam can see this' }))
  save()
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/nook/stats'))
  const saved = await app.getOverview()
  const review = saved.ok && saved.value.reviews.find(({ bookId }) => bookId === SAMPLE.reading)
  expect(review).toMatchObject({ halfStars: 7, line: 'Salty.', isHidden: true })
})

it('changes a rating and goes back to the book', async () => {
  const { router } = await renderNook(<NookFinishScreen bookId={SAMPLE.finished} />)
  expect(screen.getByRole('heading', { name: 'Your rating' })).toBeInTheDocument()
  expect(screen.getByRole('slider', { name: 'Stars' })).toHaveValue('7')
  expect(screen.getByRole('switch', { name: 'Sam can see this' })).not.toBeChecked()
  save()
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/nook/books/${SAMPLE.finished}`))
})

it('is not for the other person’s books', async () => {
  await renderNook(<NookFinishScreen bookId={SAMPLE.theirs} />)
  expect(screen.getByText('This book is not here')).toBeInTheDocument()
})

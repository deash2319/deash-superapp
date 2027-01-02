import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookChangeCoverScreen } from './nook-change-cover.screen'

it('swaps the cover and keeps the rest', async () => {
  const { app, router } = await renderNook(<NookChangeCoverScreen bookId={SAMPLE.reading} />)
  expect(screen.getByRole('button', { name: 'Use this cover' })).toBeDisabled()
  fireEvent.click(await screen.findByRole('button', { name: 'Add your own' }))
  fireEvent.click(screen.getByRole('button', { name: 'Use the plain cover' }))
  fireEvent.click(screen.getByRole('button', { name: 'Use this cover' }))
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/nook/books/${SAMPLE.reading}`))
  const saved = await app.getOverview()
  const book = saved.ok && saved.value.books.find(({ id }) => id === SAMPLE.reading)
  expect(book).toMatchObject({ page: 142, cover: { colour: null } })
})

it('is not for the other person’s books', async () => {
  await renderNook(<NookChangeCoverScreen bookId={SAMPLE.theirs} />)
  expect(screen.getByText('This book is not here')).toBeInTheDocument()
})

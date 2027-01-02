import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookListScreen } from './nook-list.screen'

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

it('shows a list’s books and renames it', async () => {
  await renderNook(<NookListScreen listId={SAMPLE.list} />)
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
  press('Edit list')
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Beach' } })
  press('Save list')
  expect(await screen.findByRole('heading', { level: 1, name: 'Beach' })).toBeInTheDocument()
})

it('deletes a list but not its books', async () => {
  const { app, router } = await renderNook(<NookListScreen listId={SAMPLE.list} />)
  press('Delete list')
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/nook'))
  expect(screen.getByText('This list is not here')).toBeInTheDocument()
  const saved = await app.getOverview()
  expect(saved.ok && saved.value.books).toHaveLength(10)
})

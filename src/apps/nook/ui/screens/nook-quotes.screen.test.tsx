import { fireEvent, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { createMockNookClient } from '../components/nook-store.component'
import { renderNook } from '../nook-test-kit'
import { NookQuotesScreen } from './nook-quotes.screen'

it('has every line you saved, newest first, and where it is from', async () => {
  await renderNook(<NookQuotesScreen />)
  expect(
    screen.getAllByRole('listitem').map((item) => item.querySelector('p')?.textContent),
  ).toEqual(['Tidewater, page 201', 'The Salt Orchard, chapter 8, page 140'])
  expect(screen.queryByLabelText('Search quotes')).not.toBeInTheDocument()
})

it('says how to keep the first one', async () => {
  await renderNook(<NookQuotesScreen />, { start: 'empty' })
  expect(screen.getByText('No quotes yet')).toBeInTheDocument()
})

it('can be searched once there are many', async () => {
  const sample = await createMockNookClient('sample').getOverview()
  if (!sample.ok) throw new Error(sample.error)
  const quote = sample.value.notes.find((note) => note.quote)
  const notes = Array.from({ length: 8 }, (_, at) => ({
    ...quote,
    id: `${at}`,
    quote: `Line ${at}`,
  }))
  const value = { ...sample.value, notes: notes as typeof sample.value.notes }
  await renderNook(<NookQuotesScreen />, {
    client: { getOverview: async () => ({ ok: true, value }) },
  })
  fireEvent.change(screen.getByLabelText('Search quotes'), { target: { value: 'line 3' } })
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  fireEvent.change(screen.getByLabelText('Search quotes'), { target: { value: 'zzz' } })
  expect(screen.getByText('No quotes match.')).toBeInTheDocument()
})

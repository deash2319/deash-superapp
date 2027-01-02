import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderNook, setSampleDay } from '../nook-test-kit'
import { genreWords, NookStatsScreen } from './nook-stats.screen'

beforeEach(setSampleDay)
afterEach(() => vi.useRealTimers())

const figure = (label: string) => screen.getByText(label).parentElement?.querySelector('dd')

it('counts the year against its goal', async () => {
  await renderNook(<NookStatsScreen />)
  expect(screen.getByRole('heading', { level: 1, name: '2027' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'of 15 books' })).toBeInTheDocument()
  expect(figure('pages')).toHaveTextContent('646')
  expect(figure('average rating')).toHaveTextContent('3.8')
  expect(figure('days in a row')).toHaveTextContent('6')
  expect(screen.getByRole('region', { name: 'Month by month' })).toHaveTextContent('Jun')
})

it('goes back to an earlier year and to all of them', async () => {
  // Early in the year, one of the sample's two was finished in the last.
  vi.setSystemTime(new Date(2027, 0, 2, 12))
  await renderNook(<NookStatsScreen />)
  expect(figure('pages')).toHaveTextContent('346')
  fireEvent.click(screen.getByRole('button', { name: '2026' }))
  expect(figure('pages')).toHaveTextContent('300')
  expect(screen.queryByRole('button', { name: /of 15/ })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'All time' }))
  expect(figure('pages')).toHaveTextContent('646')
  expect(screen.queryByRole('region', { name: 'Month by month' })).not.toBeInTheDocument()
})

it('starts with a goal to set', async () => {
  await renderNook(<NookStatsScreen />, { start: 'empty' })
  expect(screen.getByText('Books you finish pile up here.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Set a goal' }))
  expect(screen.getByRole('dialog', { name: 'Goal for 2027' })).toBeInTheDocument()
})

it('puts genres in words', () => {
  const of = (...names: string[]) => genreWords(names.map((genre) => ({ genre, books: 1 })))
  expect(of()).toBe('Your finished books have no genre yet.')
  expect(of('Mystery')).toBe('All mystery.')
  expect(of('Mystery', 'Romance', 'Memoir', 'Poetry')).toBe(
    'Mostly mystery, then romance and memoir.',
  )
})

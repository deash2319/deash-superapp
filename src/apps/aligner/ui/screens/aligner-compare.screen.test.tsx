import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { createMockAlignerContainer } from '../../server/aligner.container'
import { AlignerStore } from '../components/aligner-store.component'
import { AlignerStoreContext } from '../hooks/use-aligner-store.hook'
import { AlignerCompareScreen } from './aligner-compare.screen'

const renderCompare = () =>
  render(
    <AlignerStore start="sample">
      <AlignerCompareScreen />
    </AlignerStore>,
  )

it('starts with the first and the latest week, front on', async () => {
  renderCompare()
  expect(await screen.findByRole('combobox', { name: 'Earlier week' })).toHaveDisplayValue('Week 1')
  expect(screen.getByRole('combobox', { name: 'Later week' })).toHaveDisplayValue('Week 8')
  expect(screen.getByRole('button', { name: 'Front' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getAllByRole('img').map((img) => img.getAttribute('alt'))).toEqual([
    'No photo',
    'No photo',
  ])
})

it('switches the angle shown on both sides', async () => {
  renderCompare()
  fireEvent.click(await screen.findByRole('button', { name: 'Left' }))
  expect(screen.getByRole('button', { name: 'Left' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'Front' })).toHaveAttribute('aria-pressed', 'false')
})

it('shows an empty box for a week without that angle', async () => {
  renderCompare()
  fireEvent.click(await screen.findByRole('button', { name: 'Left' }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Earlier week' }), {
    target: { value: 'mock-checkin-2' },
  })
  expect(screen.getAllByRole('img')).toHaveLength(1)
  expect(screen.getByText('No photo')).toBeInTheDocument()
})

it('asks for two weeks of photos before comparing', async () => {
  const sample = await createMockAlignerContainer('sample', new Date()).getOverview()
  const store = {
    data: { ...sample, checkins: sample.checkins.slice(0, 1) },
    run: vi.fn(),
    isReadOnly: false,
    shared: null,
    view: 'choose' as const,
    setView: vi.fn(),
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AlignerStoreContext.Provider value={store}>{children}</AlignerStoreContext.Provider>
  )
  render(<AlignerCompareScreen />, { wrapper })
  expect(screen.getByText('Two weeks of photos are needed to compare')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Photos' })).toHaveAttribute('href', '/aligner/photos')
})

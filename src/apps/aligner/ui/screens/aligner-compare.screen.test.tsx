import { fireEvent, render, screen, within } from '@testing-library/react'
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

const photoNames = (angle: string) =>
  within(screen.getByRole('region', { name: angle }))
    .getAllByRole('img')
    .map((img) => img.getAttribute('alt'))

it('starts with the first and the latest week, every angle side by side', async () => {
  renderCompare()
  expect(await screen.findByRole('combobox', { name: 'Earlier week' })).toHaveDisplayValue('Week 1')
  expect(screen.getByRole('combobox', { name: 'Later week' })).toHaveDisplayValue('Week 8')
  // The two weeks' photos are signed once the screen shows, so they appear a moment later.
  await vi.waitFor(() => expect(photoNames('Left')).toEqual(['Week 1, left', 'Week 8, left']))
  expect(photoNames('Front')).toEqual(['Week 1, front', 'Week 8, front'])
  expect(photoNames('Right')).toEqual(['Week 1, right', 'Week 8, right'])
})

it('has no angle to pick', async () => {
  renderCompare()
  await screen.findByRole('combobox', { name: 'Earlier week' })
  expect(screen.queryByRole('button', { name: 'Front' })).not.toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'Angle' })).not.toBeInTheDocument()
})

it('shows an empty box for a week without that angle', async () => {
  renderCompare()
  fireEvent.change(await screen.findByRole('combobox', { name: 'Earlier week' }), {
    target: { value: 'mock-checkin-2' },
  })
  const left = screen.getByRole('region', { name: 'Left' })
  // Week 2 is signed once it is picked, so its photos appear a moment later.
  await vi.waitFor(() => expect(photoNames('Front')).toEqual(['Week 2, front', 'Week 8, front']))
  expect(within(left).getAllByRole('img')).toHaveLength(1)
  expect(within(left).getByText('No photo')).toBeInTheDocument()
})

it('opens a photo full width when tapped', async () => {
  renderCompare()
  fireEvent.click(await screen.findByRole('button', { name: 'Open Week 8, right' }))
  const dialog = await screen.findByRole('dialog', { name: 'Week 8, right' })
  expect(within(dialog).getByRole('img', { name: 'Week 8, right' })).toHaveClass('object-contain')
})

it('asks for two weeks of photos before comparing', async () => {
  const sample = await createMockAlignerContainer('sample', new Date()).getOverview()
  const store = {
    data: { ...sample, checkins: sample.checkins.slice(0, 1) },
    run: vi.fn(),
    ask: vi.fn(),
    isReadOnly: false,
    hasOwnTreatment: true,
    shared: null,
    view: 'choose' as const,
    setView: vi.fn(),
    photoUrls: {},
    loadPhotoUrls: vi.fn(),
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AlignerStoreContext.Provider value={store}>{children}</AlignerStoreContext.Provider>
  )
  render(<AlignerCompareScreen />, { wrapper })
  expect(screen.getByText('Two weeks of photos are needed to compare')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Photos' })).toHaveAttribute('href', '/aligner/photos')
})

it('reads the two weeks on screen with the AI', async () => {
  renderCompare()
  fireEvent.click(await screen.findByRole('button', { name: 'Compare with AI' }))
  const reading = screen.getByRole('region', { name: 'AI comparison' })
  expect(await within(reading).findByText(/Sample reading from/)).toBeInTheDocument()
})

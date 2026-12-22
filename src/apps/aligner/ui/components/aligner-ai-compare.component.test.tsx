import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, it, vi, type Mock } from 'vitest'
import type { PhotoComparison } from '../../domain/aligner-photo-comparison.entity'
import { createMockAlignerContainer } from '../../server/aligner.container'
import { AlignerStoreContext, type AlignerAsk } from '../hooks/use-aligner-store.hook'
import { AlignerStore } from './aligner-store.component'
import { AlignerAiCompare, ORTHODONTIST_NOTE } from './aligner-ai-compare.component'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

beforeEach(() => {
  toast.error.mockClear()
})

const renderOnSample = (
  earlierId = 'mock-checkin-1',
  laterId = 'mock-checkin-8',
  view?: 'shared',
) =>
  render(
    <AlignerStore start={view ? 'shared' : 'sample'} view={view}>
      <AlignerAiCompare earlierId={earlierId} laterId={laterId} />
    </AlignerStore>,
  )

const comparison: PhotoComparison = {
  id: 'p1',
  treatmentId: 't1',
  earlierCheckinId: 'c1',
  laterCheckinId: 'c2',
  reading: {
    summary: 'The front teeth look straighter.',
    overall: 'more-aligned',
    alignment: [],
    angles: [{ angle: 'front', clarity: 'slight', changes: ['The gap is smaller'] }],
    photoNotes: ['The later photo is darker'],
  },
  createdAt: new Date('2026-12-14T10:00:00Z'),
}

/** A store whose `ask` answers from the given function, for the states sample data can't reach. */
const renderWithAsk = async (ask: Mock) => {
  const sample = await createMockAlignerContainer('sample', new Date()).getOverview()
  const store = {
    data: sample,
    run: vi.fn(),
    ask: ask as unknown as AlignerAsk,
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
  return render(<AlignerAiCompare earlierId="c1" laterId="c2" />, { wrapper })
}

it('offers to compare two weeks that have no reading yet, with the orthodontist note', async () => {
  renderOnSample()
  expect(await screen.findByRole('button', { name: 'Compare with AI' })).toBeEnabled()
  expect(screen.getByText(ORTHODONTIST_NOTE)).toBeInTheDocument()
})

it('shows the reading for every angle once compared, then offers to run it again', async () => {
  renderOnSample()
  fireEvent.click(await screen.findByRole('button', { name: 'Compare with AI' }))
  const section = screen.getByRole('region', { name: 'AI comparison' })
  expect(await within(section).findByText('Looks more aligned')).toBeInTheDocument()
  expect(within(section).getByText('Left')).toBeInTheDocument()
  expect(within(section).getByText('Front')).toBeInTheDocument()
  expect(within(section).getByText('Right')).toBeInTheDocument()
  expect(within(section).getByText('Clear change')).toBeInTheDocument()
  expect(within(section).getByText('About the photos')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Run again' })).toBeInTheDocument()
})

it('shows a saved reading straight away', async () => {
  const ask = vi.fn().mockResolvedValue(comparison)
  await renderWithAsk(ask)
  expect(await screen.findByText('The front teeth look straighter.')).toBeInTheDocument()
  expect(screen.getByText('Slight change')).toBeInTheDocument()
  expect(screen.getByText('The later photo is darker')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Run again' })).toBeInTheDocument()
})

it('asks afresh when run again, and says it is working meanwhile', async () => {
  let finish: (value: PhotoComparison) => void = () => undefined
  const ask = vi
    .fn<AlignerAsk>()
    .mockResolvedValueOnce(comparison)
    .mockImplementationOnce(() => new Promise((resolve) => (finish = resolve as never)))
  await renderWithAsk(ask)
  fireEvent.click(await screen.findByRole('button', { name: 'Run again' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Comparing the photos')
  expect(screen.getByRole('button', { name: 'Run again' })).toBeDisabled()
  finish({ ...comparison, reading: { ...comparison.reading, summary: 'Newer reading.' } })
  expect(await screen.findByText('Newer reading.')).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

it('keeps the old reading when running again fails', async () => {
  const ask = vi.fn().mockResolvedValueOnce(comparison).mockResolvedValueOnce(null)
  await renderWithAsk(ask)
  fireEvent.click(await screen.findByRole('button', { name: 'Run again' }))
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Run again' })).toBeEnabled())
  expect(screen.getByText('The front teeth look straighter.')).toBeInTheDocument()
})

it('asks for two different weeks instead of comparing a week with itself', async () => {
  renderOnSample('mock-checkin-8', 'mock-checkin-8')
  expect(await screen.findByText('Pick two different weeks to compare.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Compare with AI' })).not.toBeInTheDocument()
})

it('lets someone viewing the treatment compare too', async () => {
  // The other wearer's sample rows carry their own ids.
  renderOnSample('mock-other-mock-checkin-1', 'mock-other-mock-checkin-8', 'shared')
  fireEvent.click(await screen.findByRole('button', { name: 'Compare with AI' }))
  expect(await screen.findByText('Looks more aligned')).toBeInTheDocument()
  expect(toast.error).not.toHaveBeenCalled()
})

it('shows how the alignment changed across all views when the reading has it', async () => {
  const ask = vi.fn().mockResolvedValue({
    ...comparison,
    reading: { ...comparison.reading, alignment: ['The lower front teeth are less crowded'] },
  })
  await renderWithAsk(ask)
  expect(await screen.findByText('How the alignment changed')).toBeInTheDocument()
  expect(screen.getByText('The lower front teeth are less crowded')).toBeInTheDocument()
})

it('leaves the alignment list out for a reading saved before it existed', async () => {
  await renderWithAsk(vi.fn().mockResolvedValue(comparison))
  await screen.findByText('The front teeth look straighter.')
  expect(screen.queryByText('How the alignment changed')).not.toBeInTheDocument()
})

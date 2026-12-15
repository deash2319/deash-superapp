import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerCheckinSheet, type CheckinSheetTarget } from './aligner-checkin-sheet.component'
import { AlignerStore } from './aligner-store.component'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const PREVIEW = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='

const Checkins = () => {
  const { data } = useAlignerStore()
  return <p>{data.checkins.length} check-ins</p>
}

const renderSheet = async (
  pick: (checkins: ReturnType<typeof useAlignerStore>['data']) => CheckinSheetTarget,
) => {
  const onClose = vi.fn()
  const Sheet = () => (
    <AlignerCheckinSheet target={pick(useAlignerStore().data)} onClose={onClose} />
  )
  render(
    <AlignerStore start="sample">
      <Checkins />
      <Sheet />
    </AlignerStore>,
  )
  const count = Number((await screen.findByText(/check-ins$/)).textContent?.split(' ')[0])
  return { onClose, count }
}

const newWeek = () => ({ checkin: null, takenOn: '2026-12-12', title: 'Week 9' })

const photo = () => new File(['photo'], 'front.jpg', { type: 'image/jpeg' })

beforeEach(() => {
  toast.mockClear()
  URL.createObjectURL = vi.fn(() => PREVIEW)
})

afterEach(() => {
  vi.restoreAllMocks()
})

it('needs at least one photo', async () => {
  const { onClose } = await renderSheet(newWeek)
  fireEvent.click(screen.getByRole('button', { name: 'Save photos' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Add at least one photo.')
  expect(onClose).not.toHaveBeenCalled()
})

it('shows a picked photo and saves the week', async () => {
  const { onClose, count } = await renderSheet(newWeek)
  expect(screen.getByText('Add front')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Front photo'), { target: { files: [photo()] } })
  expect(screen.getByText('Retake front')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Front' })).toHaveAttribute('src', PREVIEW)

  fireEvent.click(screen.getByRole('button', { name: 'Save photos' }))
  expect(await screen.findByText(`${count + 1} check-ins`)).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Photos saved')
  expect(onClose).toHaveBeenCalled()
})

it('opens an earlier week with its photos and note', async () => {
  await renderSheet((data) => ({
    checkin: data.checkins.find((checkin) => checkin.id === 'mock-checkin-5') ?? null,
    takenOn: '2026-11-01',
    title: 'Week 5',
  }))
  expect(screen.getByRole('dialog', { name: 'Week 5' })).toBeInTheDocument()
  // The saved photos are signed once the sheet opens, so they appear a moment later.
  expect(await screen.findByText('Retake left')).toBeInTheDocument()
  expect(screen.getByRole('textbox')).toHaveValue('New attachments on the top teeth')
})

it('keeps the note short', async () => {
  await renderSheet((data) => ({
    checkin: data.checkins[0] ?? null,
    takenOn: '2026-11-01',
    title: 'Week 8',
  }))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'x'.repeat(201) } })
  fireEvent.click(screen.getByRole('button', { name: 'Save photos' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Keep the note under 200 characters.')
})

it('deletes a week after asking', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const { onClose, count } = await renderSheet((data) => ({
    checkin: data.checkins[0] ?? null,
    takenOn: '2026-11-01',
    title: 'Week 8',
  }))
  fireEvent.click(screen.getByRole('button', { name: 'Delete photos' }))
  expect(await screen.findByText(`${count - 1} check-ins`)).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Deleted')
  expect(onClose).toHaveBeenCalled()
})

it('offers no delete for a new week', async () => {
  await renderSheet(newWeek)
  expect(screen.queryByRole('button', { name: 'Delete photos' })).not.toBeInTheDocument()
})

import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { addDays } from '../../domain/aligner-day.entity'
import { toTakenOn } from '../../domain/aligner-photo-checkin.entity'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerCheckinSheet, type CheckinSheetTarget } from './aligner-checkin-sheet.component'
import { AlignerStore } from './aligner-store.component'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const readPhotoTakenAt = vi.hoisted(() => vi.fn(async (): Promise<Date | null> => null))
vi.mock('@/lib/photo/photo-taken-at', () => ({ readPhotoTakenAt }))

const PREVIEW = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='

const Checkins = () => {
  const { data } = useAlignerStore()
  return (
    <>
      <p>{data.checkins.length} check-ins</p>
      <p data-testid="days">{data.checkins.map((checkin) => checkin.takenOn).join(' ')}</p>
    </>
  )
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
  readPhotoTakenAt.mockReset()
  readPhotoTakenAt.mockResolvedValue(null)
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

/** A new check-in opened today, as the Photos screen opens one. */
const today = () => ({ checkin: null, takenOn: toTakenOn(new Date()), title: 'Week 9' })

/** Fifty days into the sample treatment, which started sixty days ago: week 8. */
const tenDaysAgo = () => addDays(new Date(), -10)

it('opens the album from each photo', async () => {
  await renderSheet(newWeek)
  const album = screen.getByLabelText('Left photo from your album')
  const click = vi.spyOn(album, 'click')
  fireEvent.click(screen.getByRole('button', { name: 'Pick left from album' }))
  expect(click).toHaveBeenCalled()
  expect(album).not.toHaveAttribute('capture')
  expect(screen.getByLabelText('Left photo')).toHaveAttribute('capture', 'environment')
})

it('shows a photo picked from the album and saves the week', async () => {
  const { onClose, count } = await renderSheet(newWeek)
  fireEvent.change(screen.getByLabelText('Front photo from your album'), {
    target: { files: [photo()] },
  })
  expect(screen.getByRole('img', { name: 'Front' })).toHaveAttribute('src', PREVIEW)
  expect(screen.getByText('Retake front')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Save photos' }))
  expect(await screen.findByText(`${count + 1} check-ins`)).toBeInTheDocument()
  expect(onClose).toHaveBeenCalled()
})

it('reads no date from a camera shot', async () => {
  await renderSheet(today)
  fireEvent.change(screen.getByLabelText('Front photo'), { target: { files: [photo()] } })
  expect(readPhotoTakenAt).not.toHaveBeenCalled()
})

it('offers the day an album photo was taken, and saves the week for that day', async () => {
  readPhotoTakenAt.mockResolvedValue(tenDaysAgo())
  const { count } = await renderSheet(today)
  fireEvent.change(screen.getByLabelText('Front photo from your album'), {
    target: { files: [photo()] },
  })
  const offer = await screen.findByRole('region', { name: 'When the photo was taken' })
  expect(offer).toHaveTextContent('in week 8')

  fireEvent.click(screen.getByRole('button', { name: /^Use / }))
  expect(screen.queryByRole('region', { name: 'When the photo was taken' })).toBeNull()
  expect(screen.getByText(/^Saving for .*, week 8\.$/)).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Save photos' }))
  expect(await screen.findByText(`${count + 1} check-ins`)).toBeInTheDocument()
  expect(screen.getByTestId('days').textContent?.split(' ')).toContain(toTakenOn(tenDaysAgo()))
})

it('keeps today when the album photo’s day is turned down', async () => {
  readPhotoTakenAt.mockResolvedValue(tenDaysAgo())
  const { count } = await renderSheet(today)
  fireEvent.change(screen.getByLabelText('Right photo from your album'), {
    target: { files: [photo()] },
  })
  fireEvent.click(await screen.findByRole('button', { name: 'Keep today' }))
  expect(screen.queryByRole('region', { name: 'When the photo was taken' })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Save photos' }))
  expect(await screen.findByText(`${count + 1} check-ins`)).toBeInTheDocument()
  const days = screen.getByTestId('days').textContent?.split(' ')
  expect(days).toContain(toTakenOn(new Date()))
  expect(days).not.toContain(toTakenOn(tenDaysAgo()))
})

it('dates the set by the first album photo picked', async () => {
  readPhotoTakenAt.mockResolvedValue(tenDaysAgo())
  await renderSheet(today)
  fireEvent.change(screen.getByLabelText('Left photo from your album'), {
    target: { files: [photo()] },
  })
  await screen.findByRole('region', { name: 'When the photo was taken' })
  fireEvent.change(screen.getByLabelText('Right photo from your album'), {
    target: { files: [photo()] },
  })
  expect(readPhotoTakenAt).toHaveBeenCalledTimes(1)
})

it('offers no other day when a saved week gets an album photo', async () => {
  readPhotoTakenAt.mockResolvedValue(tenDaysAgo())
  await renderSheet((data) => ({
    checkin: data.checkins[0] ?? null,
    takenOn: data.checkins[0]?.takenOn ?? '2026-11-01',
    title: 'Week 8',
  }))
  fireEvent.change(screen.getByLabelText('Front photo from your album'), {
    target: { files: [photo()] },
  })
  await vi.waitFor(() => expect(readPhotoTakenAt).toHaveBeenCalled())
  expect(screen.queryByRole('region', { name: 'When the photo was taken' })).toBeNull()
})

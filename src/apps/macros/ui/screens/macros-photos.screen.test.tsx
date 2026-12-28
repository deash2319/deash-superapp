import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { MacrosStore } from '../components/macros-store.component'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosPhotosScreen } from './macros-photos.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())

const thumb = { mimeType: 'image/jpeg', base64: 'dA==' } as const

/** Logs two meals with photos on two days, then shows the gallery. */
const Seed = () => {
  const { data, run } = useMacrosStore()
  const meal = (name: string, eatenOn: string, hour: number) =>
    run((app) =>
      app.saveFoodEntry({
        id: null,
        draft: {
          eatenOn,
          eatenAt: new Date(`${eatenOn}T${String(hour).padStart(2, '0')}:00:00`),
          meal: 'lunch',
          name,
          eatenPercent: 100,
          nutrition: { calories: 500, proteinG: 20, carbsG: 60, fatG: 15 },
          estimateSource: 'ai',
          aiConfidence: 'medium',
          note: null,
        },
        photo: thumb,
      }),
    )
  return data.entries.some((entry) => entry.photoPath) ? (
    <MacrosPhotosScreen />
  ) : (
    <button
      type="button"
      onClick={async () => {
        await meal('Laksa', '2026-12-11', 12)
        await meal('Chicken rice', '2026-12-12', 12)
      }}
    >
      Seed
    </button>
  )
}

it('says what the gallery is for while there are no photos', async () => {
  render(
    <MacrosStore start="sample">
      <MacrosPhotosScreen />
    </MacrosStore>,
  )
  expect(await screen.findByText('No meal photos yet')).toBeInTheDocument()
})

it('shows meal photos as thumbnails by day, newest first, and opens one', async () => {
  render(
    <MacrosStore start="empty">
      <Seed />
    </MacrosStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Seed' }))
  const today = await screen.findByRole('region', { name: 'Today' })
  const yesterday = screen.getByRole('region', { name: 'Yesterday' })
  expect(today.compareDocumentPosition(yesterday) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  const tile = within(today).getByRole('button', { name: 'Chicken rice, 500 kcal' })
  expect(within(tile).getByRole('presentation')).toHaveAttribute(
    'src',
    'data:image/jpeg;base64,dA==',
  )
  fireEvent.click(tile)
  const sheet = await screen.findByRole('dialog', { name: 'Edit food' })
  expect(within(sheet).getByRole('img', { name: 'Photo of Chicken rice' })).toBeInTheDocument()
  expect(within(sheet).getByRole('button', { name: 'Log again today' })).toBeInTheDocument()
})

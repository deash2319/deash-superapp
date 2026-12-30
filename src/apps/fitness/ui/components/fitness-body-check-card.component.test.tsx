import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { BodyCheckCard } from './fitness-body-check-card.component'
import { FitnessStore } from './fitness-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const renderCard = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <FitnessStore start={start}>
      <BodyCheckCard />
    </FitnessStore>,
  )
const openSheet = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Mark it' }))
  return within(screen.getByRole('dialog', { name: 'How it feels' }))
}

beforeEach(() => vi.clearAllMocks())

describe('BodyCheckCard', () => {
  it('saves a day where all is normal in one tap, then folds away', async () => {
    renderCard('empty')
    expect(await screen.findByText('No entries yet.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'All normal' }))
    expect(
      await screen.findByRole('button', { name: 'How your body feels: saved today' }),
    ).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Saved how you feel')
  })

  it('marks a muscle on both sides, clears it when tapped again, and saves', async () => {
    renderCard('empty')
    const sheet = await openSheet()
    await userEvent.click(sheet.getByRole('button', { name: 'Left quads' }))
    expect(sheet.getByRole('button', { name: 'Right quads, good sore' })).toBeInTheDocument()
    expect(sheet.getByRole('status')).toHaveTextContent('Quads: good sore')
    await userEvent.click(sheet.getByRole('button', { name: 'Left quads, good sore' }))
    expect(sheet.getByRole('button', { name: 'Save as all normal' })).toBeInTheDocument()
    await userEvent.click(sheet.getByRole('radio', { name: 'Back' }))
    await userEvent.click(sheet.getByRole('button', { name: 'Left hamstrings' }))
    await userEvent.click(sheet.getByRole('button', { name: 'Save entry' }))
    expect(
      await screen.findByRole('button', { name: 'How your body feels: saved today' }),
    ).toBeInTheDocument()
  })

  it('lets a joint only hurt, on the side tapped, and asks what to do about it', async () => {
    renderCard('empty')
    const sheet = await openSheet()
    await userEvent.click(sheet.getByRole('button', { name: 'Left knee' }))
    expect(sheet.getByRole('status')).toHaveTextContent('can only be marked with Hurts')
    await userEvent.click(sheet.getByRole('radio', { name: 'Hurts' }))
    await userEvent.click(sheet.getByRole('button', { name: 'Left knee' }))
    const ask = within(sheet.getByRole('region', { name: 'Left knee hurts' }))
    expect(ask.getByRole('radio', { name: 'Only today' })).toBeChecked()
    await userEvent.click(ask.getByRole('radio', { name: 'Careful' }))
    await userEvent.click(sheet.getByRole('button', { name: 'Save entry' }))
    await userEvent.click(
      await screen.findByRole('button', { name: 'How your body feels: saved today' }),
    )
    expect(screen.getByText('Left knee, careful')).toBeInTheDocument()
  })

  it('goes back to the last entry, copies it, and marks an injury healed with Undo', async () => {
    renderCard()
    const sheet = await openSheet()
    // The careful shoulder carries over by itself; the rest starts blank.
    expect(sheet.getByRole('button', { name: 'Left shoulders, hurts' })).toBeInTheDocument()
    expect(sheet.getByRole('button', { name: 'Left quads' })).toBeInTheDocument()
    await userEvent.click(sheet.getByRole('button', { name: 'Previous entry' }))
    expect(sheet.getByRole('button', { name: 'Left quads, good sore' })).toBeInTheDocument()
    expect(sheet.queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument()
    await userEvent.click(sheet.getByRole('button', { name: 'Next entry' }))
    await userEvent.click(sheet.getByRole('button', { name: /^Copy/ }))
    expect(sheet.getByRole('button', { name: 'Left quads, good sore' })).toBeInTheDocument()
    await userEvent.click(sheet.getByRole('button', { name: 'It has healed' }))
    expect(await sheet.findByRole('button', { name: 'Left shoulders' })).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Left shoulder has healed', expect.anything())
  })

  it('keeps marks that were not saved, and says so on the card', async () => {
    renderCard('empty')
    const sheet = await openSheet()
    await userEvent.click(sheet.getByRole('button', { name: 'Left chest' }))
    await userEvent.click(sheet.getByRole('button', { name: 'Close' }))
    expect(await screen.findByText('Marked, not saved yet.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'All normal' })).not.toBeInTheDocument()
  })
})

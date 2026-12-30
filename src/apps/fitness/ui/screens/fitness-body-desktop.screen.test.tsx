import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { FitnessStore } from '../components/fitness-store.component'
import { FitnessBodyDesktopScreen } from './fitness-body-desktop.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 30, 20))
})
afterAll(() => vi.useRealTimers())

const renderBody = async () => {
  render(
    <FitnessStore start="sample">
      <FitnessBodyDesktopScreen planHref="/health/plan" />
    </FitnessStore>,
  )
  await screen.findByRole('heading', { name: 'Body' })
}
const front = () =>
  within(screen.getByRole('group', { name: /^How your body feels, from the front/ }))
const say = async (part: string, feeling: string) => {
  await userEvent.click(front().getByRole('button', { name: new RegExp(`^${part}`) }))
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: feeling }))
}

describe('FitnessBodyDesktopScreen', () => {
  it('opens today blank, with what was trained and the injuries beside it', async () => {
    await renderBody()
    expect(screen.getByText('Today, 30 Dec')).toBeInTheDocument()
    expect(screen.getByText('New entry')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save as all normal' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'What you trained, from the back' })).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: /^Left shoulder, careful, since 8 Dec: loaded by/ }),
    ).toBeInTheDocument()
    // The recorded injury shows without being marked.
    expect(front().getByRole('button', { name: 'Left shoulders, hurts' })).toBeInTheDocument()
  })

  it('marks a part, says what stands out, and saves it', async () => {
    await renderBody()
    await say('Left quads', 'Feels unworked')
    expect(front().getByRole('button', { name: 'Right quads, feels unworked' })).toBeInTheDocument()
    const out = within(screen.getByRole('region', { name: 'What stands out' }))
    expect(out.getByRole('heading', { name: 'Quads feel unworked' })).toBeInTheDocument()
    expect(screen.getByText('New entry, not saved yet')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }))
    expect(await screen.findByText('Saved entry')).toBeInTheDocument()
  })

  it('offers a joint only Hurts, asks what to do, and records the injury with the entry', async () => {
    await renderBody()
    await userEvent.click(front().getByRole('button', { name: 'Right knee' }))
    const panel = within(screen.getByRole('dialog', { name: 'Knee: how it feels' }))
    expect(panel.queryByRole('button', { name: 'Good sore' })).not.toBeInTheDocument()
    await userEvent.click(panel.getByRole('button', { name: 'Hurts' }))
    expect(screen.getByRole('heading', { name: 'Right knee hurts' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Avoid' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }))
    expect(
      await screen.findByRole('img', { name: /Right knee, avoid, since 30 Dec/ }),
    ).toBeInTheDocument()
  })

  it('goes from entry to entry, and copies the last one into today', async () => {
    await renderBody()
    await userEvent.click(screen.getByRole('button', { name: 'Previous entry' }))
    expect(screen.getByText('Sun 27 Dec')).toBeInTheDocument()
    expect(screen.getByText('Saved entry')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous entry' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next entry' }))
    await userEvent.click(screen.getByRole('button', { name: 'Copy 27 Dec' }))
    expect(front().getByRole('button', { name: 'Left quads, good sore' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(screen.getByText('New entry')).toBeInTheDocument()
  })

  it('says one side alone, and ends an injury that has healed', async () => {
    await renderBody()
    await userEvent.click(front().getByRole('button', { name: 'Left quads' }))
    const panel = within(screen.getByRole('dialog', { name: 'Quads: how it feels' }))
    await userEvent.click(panel.getByRole('radio', { name: 'Left' }))
    await userEvent.click(panel.getByRole('button', { name: 'Too sore' }))
    expect(front().getByRole('button', { name: 'Left quads, too sore' })).toBeInTheDocument()
    expect(front().getByRole('button', { name: 'Right quads' })).toBeInTheDocument()
    await userEvent.click(front().getByRole('button', { name: /^Left shoulders/ }))
    await userEvent.click(screen.getByRole('button', { name: 'It has healed' }))
    expect(
      await screen.findByRole('img', { name: /^Left shoulder, careful, healed 30 Dec/ }),
    ).toBeInTheDocument()
  })
})

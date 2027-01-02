import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { HubContext } from '@/lib/hub-context/hub-context.entity'
import { HubContextProvider } from '@/lib/hub-context/hub-context.provider'
import { toast } from '@/lib/ui/toast'
import { accentsFrom, changesTo, withAccents } from '../../domain/money-accent.entity'
import { MoneyColours } from '../components/money-colours.component'
import { MoneyStore } from '../components/money-store.component'
import type { SaveAccents } from '../hooks/use-money-colours.hook'
import { MoneyColoursScreen } from './money-colours.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

let person = 0
const renderScreen = async (money: unknown = {}) => {
  let stored = accentsFrom(money)
  const save = vi.fn<SaveAccents>(async (changes) => {
    stored = withAccents(stored, changes)
    return { ok: true, value: stored }
  })
  const hub: HubContext = {
    userId: `screen-${(person += 1)}`,
    householdId: 'h1',
    members: [],
    themes: {},
    accents: { money },
  }
  render(
    <HubContextProvider value={hub}>
      <MoneyColours part="mine" save={save}>
        <MoneyStore start="sample" today={new Date(2026, 11, 20, 12)}>
          <MoneyColoursScreen />
        </MoneyStore>
      </MoneyColours>
    </HubContextProvider>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Colours' })
  return save
}

const part = (name: RegExp) =>
  within(screen.getByRole('list', { name: 'Parts' })).getByRole('button', { name })
const set = (name: RegExp) => screen.getByRole('button', { name })

beforeEach(() => vi.clearAllMocks())

describe('MoneyColoursScreen', () => {
  it('shows each part with the colour it has now, and says they are only yours', async () => {
    await renderScreen({ record: 'rust' })
    expect(part(/^Mine, Settings/)).toHaveTextContent('Teal')
    expect(part(/^Record/)).toHaveTextContent('Rust')
    expect(part(/^Scan/)).toHaveTextContent('Blue')
    expect(part(/^Cards/)).toHaveTextContent('Teal')
    expect(screen.getByText('Only yours. Ash’s stay as they are.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Settings' })).toBeInTheDocument()
  })

  it('picks a colour for one part', async () => {
    const user = userEvent.setup()
    const save = await renderScreen()
    await user.click(part(/^Cards/))
    const sheet = within(await screen.findByRole('dialog', { name: 'Cards' }))
    await user.click(sheet.getByRole('radio', { name: 'Green' }))
    await user.click(sheet.getByRole('button', { name: 'Use Green' }))
    expect(part(/^Cards/)).toHaveTextContent('Green')
    expect(save).toHaveBeenCalledExactlyOnceWith({ cards: 'green' })
  })

  it('a set changes all four at once, and Undo puts back what was there', async () => {
    const user = userEvent.setup()
    const save = await renderScreen({ mine: 'green' })
    expect(set(/^As it was/)).toHaveAttribute('aria-pressed', 'false')
    await user.click(set(/^Sunset/))
    expect(set(/^Sunset/)).toHaveAttribute('aria-pressed', 'true')
    expect(part(/^Record/)).toHaveTextContent('Berry')
    await waitFor(() => expect(save).toHaveBeenCalledOnce())
    const [message, options] = vi.mocked(toast).mock.calls.at(-1) ?? []
    expect(message).toBe('Colours changed to Sunset')
    act(() => (options as unknown as { action: { onClick: () => void } }).action.onClick())
    expect(part(/^Mine/)).toHaveTextContent('Green')
    expect(part(/^Record/)).toHaveTextContent('Plum')
    expect(save).toHaveBeenLastCalledWith(changesTo({ mine: 'green' }))
  })

  it('Undo of a set leaves a colour that was picked after it', async () => {
    const user = userEvent.setup()
    const save = await renderScreen()
    await user.click(set(/^Garden/))
    const options = vi.mocked(toast).mock.calls.at(-1)?.[1]
    await user.click(part(/^Cards/))
    await user.click(await screen.findByRole('radio', { name: 'Sky' }))
    await user.click(screen.getByRole('button', { name: 'Use Sky' }))
    act(() => (options as unknown as { action: { onClick: () => void } }).action.onClick())
    expect(part(/^Cards/)).toHaveTextContent('Sky')
    expect(part(/^Mine/)).toHaveTextContent('Green')
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('“As it was” clears the picks', async () => {
    const user = userEvent.setup()
    const save = await renderScreen({ mine: 'green' })
    await user.click(set(/^As it was/))
    expect(save).toHaveBeenCalledExactlyOnceWith(changesTo({}))
    expect(set(/^As it was/)).toHaveAttribute('aria-pressed', 'true')
  })
})

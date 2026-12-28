import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockMoneyCardsContainer } from '../../server/money-cards.container'
import { createMoneyMocks } from '../../server/money.container'
import { useMoneyCards } from '../hooks/use-money-cards.hook'
import { CARDS_TODAY, renderInCards } from './money-cards.fixture'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const Probe = () => {
  const { state, run } = useMoneyCards()
  return (
    <div>
      <p>{state.status === 'ready' ? `${state.data.cards.length} cards` : state.status}</p>
      <button onClick={() => run((app) => app.deleteCard('mock-card-miles'), 'Removed')}>
        Theirs
      </button>
      <button onClick={() => run((app) => app.deleteCard('mock-card-cashback'), 'Removed')}>
        Mine
      </button>
      <button
        onClick={() =>
          run(async () => {
            throw new Error('offline')
          })
        }
      >
        Offline
      </button>
    </div>
  )
}

const databaseActions = () =>
  createMockMoneyCardsContainer(createMoneyMocks(CARDS_TODAY).people, CARDS_TODAY)

describe('MoneyCardsStore', () => {
  it('reads the cards once a screen asks, and again after a change', async () => {
    const user = userEvent.setup()
    renderInCards(<Probe />)
    expect(await screen.findByText('2 cards')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mine' }))
    expect(await screen.findByText('1 cards')).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Removed')
  })

  it('says why a change was refused and leaves the cards as they are', async () => {
    const user = userEvent.setup()
    renderInCards(<Probe />)
    await screen.findByText('2 cards')
    await user.click(screen.getByRole('button', { name: 'Theirs' }))
    expect(toast.error).toHaveBeenCalledWith('That belongs to someone else.')
    expect(screen.getByText('2 cards')).toBeInTheDocument()
  })

  it('says a change did not save when the connection drops', async () => {
    const user = userEvent.setup()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderInCards(<Probe />)
    await screen.findByText('2 cards')
    await user.click(screen.getByRole('button', { name: 'Offline' }))
    expect(toast.error).toHaveBeenCalledWith(
      'That did not save. Check your connection and try again.',
    )
  })

  it('uses the server actions when it is given them, and shows when reading fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const actions = databaseActions()
    const getCards = vi.spyOn(actions, 'getCards').mockRejectedValueOnce(new Error('offline'))
    renderInCards(<Probe />, actions)
    expect(await screen.findByText('failed')).toBeInTheDocument()
    expect(getCards).toHaveBeenCalledTimes(1)
  })

  it('does not read anything until a screen asks', async () => {
    const actions = databaseActions()
    const getCards = vi.spyOn(actions, 'getCards')
    renderInCards(<p>Another tab</p>, actions)
    await screen.findByText('Another tab')
    await waitFor(() => expect(getCards).not.toHaveBeenCalled())
  })
})

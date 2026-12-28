import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MoneyCardsContext, useMoneyCards, type MoneyCardsStore } from './use-money-cards.hook'

const Probe = () => <p>{useMoneyCards().state.status}</p>

describe('useMoneyCards', () => {
  it('asks the store to read the cards when they have not been read yet', () => {
    const store: MoneyCardsStore = { state: { status: 'idle' }, load: vi.fn(), run: vi.fn() }
    render(
      <MoneyCardsContext.Provider value={store}>
        <Probe />
      </MoneyCardsContext.Provider>,
    )
    expect(store.load).toHaveBeenCalledTimes(1)
  })

  it('reads nothing again once they are loading or read', () => {
    const store: MoneyCardsStore = { state: { status: 'loading' }, load: vi.fn(), run: vi.fn() }
    render(
      <MoneyCardsContext.Provider value={store}>
        <Probe />
      </MoneyCardsContext.Provider>,
    )
    expect(screen.getByText('loading')).toBeInTheDocument()
    expect(store.load).not.toHaveBeenCalled()
  })

  it('needs the store around it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Probe />)).toThrow('useMoneyCards needs <MoneyCardsStore> around it')
  })
})

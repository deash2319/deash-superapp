import { render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { lastScreen } from '@/lib/feedback/feedback-screen'
import * as cardActions from '../../server/money-cards.actions'
import { createMockMoneyCardsContainer } from '../../server/money-cards.container'
import * as actions from '../../server/money.actions'
import { createMockMoneyContainer, createMoneyMocks } from '../../server/money.container'
import {
  MONEY_CARDS_SERVER_ACTIONS,
  MONEY_SERVER_ACTIONS,
  MoneyShell,
  moneyPartOf,
} from './money-shell.component'

const env = vi.fn((): { url: string; key: string } | null => null)

vi.mock('next/navigation', () => ({ usePathname: () => '/money/record' }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: () => env() }))
vi.mock('../../server/money.actions', () => {
  const names = [
    'addStarterCategoriesAction',
    'addToPotAction',
    'categoriseTransactionAction',
    'deleteCategoryAction',
    'deleteFriendBillAction',
    'deleteFriendGroupAction',
    'deletePotAction',
    'deletePotContributionAction',
    'deleteScanAction',
    'deleteSharedExpenseAction',
    'deleteSplitPresetAction',
    'deleteTransactionAction',
    'getMoneyOverviewAction',
    'getScanAction',
    'importStatementAction',
    'readReceiptAction',
    'recordFriendPaymentAction',
    'saveCategoryAction',
    'saveFriendAction',
    'saveFriendBillAction',
    'saveFriendGroupAction',
    'savePotAction',
    'saveScanAction',
    'saveSharedExpenseAction',
    'saveSplitPresetAction',
    'saveTransactionAction',
    'setFriendRemovedAction',
    'settleUpAction',
    'undoFriendPaymentAction',
    'undoSettlementAction',
  ]
  return Object.fromEntries(names.map((name) => [name, vi.fn()]))
})

vi.mock('../../server/money-cards.actions', () => {
  const names = [
    'addMccRulesAction',
    'deleteCardAction',
    'deleteMccRuleAction',
    'getCardsAction',
    'saveCardAction',
    'sendTestCardReminderAction',
    'tickCardCheckAction',
    'untickCardCheckAction',
  ]
  return {
    ...Object.fromEntries(names.map((name) => [name, vi.fn()])),
    saveMoneyAccentsAction: vi.fn(),
    saveMoneyTimeZoneAction: vi.fn(async () => ({ ok: true, value: null })),
  }
})

afterEach(() => {
  env.mockReturnValue(null)
  vi.clearAllMocks()
})

describe('MoneyShell', () => {
  it('has a bottom bar with Mine, Record, Scan, Cards and Settings, and marks the one open', async () => {
    render(
      <MoneyShell>
        <p>Screen</p>
      </MoneyShell>,
    )
    expect(await screen.findByText('Screen')).toBeInTheDocument()
    const links = within(screen.getByRole('navigation', { name: 'Money' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'Mine',
      'Record',
      'Scan',
      'Cards',
      'Settings',
    ])
    expect(links[3]).toHaveAttribute('href', '/money/cards')
    expect(links[1]).toHaveAttribute('aria-current', 'page')
    expect(links[0]).not.toHaveAttribute('aria-current')
  })

  it('gives the screen the colours of its part', async () => {
    render(
      <MoneyShell>
        <p>Screen</p>
      </MoneyShell>,
    )
    const screenText = await screen.findByText('Screen')
    expect(screenText).toBeInTheDocument()
    expect(document.querySelector('[data-money-part]')).toHaveAttribute('data-money-part', 'record')
  })

  it('remembers the screen for feedback notes', async () => {
    sessionStorage.clear()
    render(
      <MoneyShell>
        <p>Screen</p>
      </MoneyShell>,
    )
    await screen.findByText('Screen')
    // The tracker writes in an effect, which can run just after the screen first shows.
    await waitFor(() => expect(lastScreen('money')).toBe('/money/record'))
  })
})

describe('MoneyShell data source', () => {
  it('runs on sample data, with no server calls, before Supabase is set up', async () => {
    render(
      <MoneyShell>
        <p>Screen</p>
      </MoneyShell>,
    )
    await screen.findByText('Screen')
    expect(actions.getMoneyOverviewAction).not.toHaveBeenCalled()
    expect(cardActions.getCardsAction).not.toHaveBeenCalled()
    expect(cardActions.saveMoneyTimeZoneAction).not.toHaveBeenCalled()
  })

  it('reads Supabase through the server actions once Supabase is set up', async () => {
    env.mockReturnValue({ url: 'http://localhost', key: 'key' })
    const today = new Date()
    const overview = await createMockMoneyContainer('empty', today).getOverview({
      month: '2026-12',
      today,
    })
    vi.mocked(actions.addStarterCategoriesAction).mockResolvedValue({
      ok: true,
      value: { added: 0 },
    })
    vi.mocked(actions.getMoneyOverviewAction).mockResolvedValue(overview)
    render(
      <MoneyShell>
        <p>Screen</p>
      </MoneyShell>,
    )
    await screen.findByText('Screen')
    expect(actions.addStarterCategoriesAction).toHaveBeenCalledTimes(1)
    // Cards are read only when the Cards tab opens; the time zone is saved for the reminders.
    expect(cardActions.getCardsAction).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(cardActions.saveMoneyTimeZoneAction).toHaveBeenCalledWith(expect.any(String)),
    )
    await waitFor(() =>
      expect(actions.getMoneyOverviewAction).toHaveBeenCalledWith({
        month: expect.stringMatching(/^\d{4}-\d{2}$/),
        today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/),
      }),
    )
  })

  it('shows the overview the server read straight away, without loading it again', async () => {
    env.mockReturnValue({ url: 'http://localhost', key: 'key' })
    const today = new Date(2026, 11, 20, 9)
    const overview = await createMockMoneyContainer('empty', today).getOverview({
      month: '2026-12',
      today,
    })
    render(
      <MoneyShell initial={{ overview, today: '2026-12-20T09:00:00' }}>
        <p>Screen</p>
      </MoneyShell>,
    )
    await screen.findByText('Screen')
    expect(actions.addStarterCategoriesAction).not.toHaveBeenCalled()
    expect(actions.getMoneyOverviewAction).not.toHaveBeenCalled()
  })

  it('has a server action for every use case but reading a receipt', () => {
    const container = createMockMoneyContainer('empty', new Date())
    const useCases = Object.keys(container).filter((name) => name !== 'readReceipt')
    expect(Object.keys(MONEY_SERVER_ACTIONS).sort()).toEqual(useCases.sort())
  })

  it('has a server action for every Cards use case', () => {
    const container = createMockMoneyCardsContainer(createMoneyMocks(new Date()).people, new Date())
    expect(Object.keys(MONEY_CARDS_SERVER_ACTIONS).sort()).toEqual(Object.keys(container).sort())
  })
})

describe('moneyPartOf', () => {
  it('reads the part from the address', () => {
    expect(moneyPartOf('/money')).toBe('mine')
    expect(moneyPartOf('/money/record')).toBe('record')
    expect(moneyPartOf('/money/record/friends')).toBe('record')
    expect(moneyPartOf('/money/scan')).toBe('scan')
    expect(moneyPartOf('/money/settings')).toBe('mine')
    expect(moneyPartOf('/money/cards')).toBe('cards')
  })
})

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme } from '@/lib/ui/app-theme'
import { rememberScreen } from '@/lib/feedback/feedback-screen'
import { getFeedbackStore, startSampleFeedback } from '@/lib/feedback/use-feedback.hook'
import { toast } from '@/lib/ui/toast'
import { MoneyStore } from '../components/money-store.component'
import { createMockMoneyContainer } from '../../server/money.container'
import { MONEY_FEEDBACK_SCREENS, MoneySettingsScreen } from './money-settings.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const renderSettings = async () => {
  render(
    <MoneyStore start="sample" today={today}>
      <MoneySettingsScreen />
    </MoneyStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Settings' })
}

beforeEach(async () => {
  sessionStorage.clear()
  await startSampleFeedback('empty').ready()
})

describe('MoneySettingsScreen', () => {
  it('has the card reminders, which both of you get at 9 AM', async () => {
    await renderSettings()
    const reminders = screen.getByRole('region', { name: 'Reminders' })
    expect(reminders).toHaveTextContent('Card checks on this phone at 9 AM, your time')
    expect(reminders).toHaveTextContent('Both of you get them')
  })

  it('lists the categories of Mine and Us, with budgets, and the merchants sorted', async () => {
    await renderSettings()
    const mine = screen.getByRole('region', { name: 'Mine' })
    expect(within(mine).getByRole('button', { name: /^Food/ })).toHaveTextContent('$400 a month')
    expect(within(mine).getByRole('button', { name: /^Fun/ })).toHaveTextContent('No budget')
    expect(within(mine).queryByRole('button', { name: /^Gifts/ })).not.toBeInTheDocument()
    const us = screen.getByRole('region', { name: 'Us' })
    expect(within(us).getByRole('button', { name: /^Groceries/ })).toHaveTextContent(
      'You 50%, Ash 50% · No budget',
    )
    expect(within(us).getByRole('button', { name: /^Home and/ })).toHaveTextContent(
      'You 65%, Ash 35% · No budget',
    )
    const merchants = screen.getByRole('region', { name: 'Merchants you sorted' })
    expect(merchants).toHaveTextContent('grab trip → Transport')
  })

  it('leads to the stops on the split slider', async () => {
    await renderSettings()
    const link = screen.getByRole('link', { name: /^Splits/ })
    expect(link).toHaveAttribute('href', '/money/settings/splits')
    expect(link).toHaveTextContent('The stops on the slider')
    expect(MONEY_FEEDBACK_SCREENS).toContainEqual({
      path: '/money/settings/splits',
      label: 'Splits',
    })
  })

  it('leads to the colours', async () => {
    await renderSettings()
    expect(screen.getByRole('link', { name: /^Colours/ })).toHaveAttribute(
      'href',
      '/money/settings/colours',
    )
  })

  it('has no splits to set while you are the only one', async () => {
    const app = createMockMoneyContainer('sample', today)
    render(
      <MoneyStore
        start="sample"
        today={today}
        actions={{
          ...app,
          getOverview: async ({ month }) => {
            const overview = await app.getOverview({ month, today })
            return { ...overview, people: { ...overview.people, partner: null } }
          },
        }}
      >
        <MoneySettingsScreen />
      </MoneyStore>,
    )
    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    expect(screen.queryByRole('link', { name: /^Splits/ })).not.toBeInTheDocument()
  })

  it('adds a category to Us', async () => {
    const user = userEvent.setup()
    await renderSettings()
    const us = screen.getByRole('region', { name: 'Us' })
    await user.click(within(us).getByRole('button', { name: 'Add' }))
    const sheet = await screen.findByRole('dialog', { name: 'New category' })
    expect(within(sheet).getByText('Shared: you both see it in Us.')).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('Name'), 'Pets')
    await user.click(within(sheet).getByRole('button', { name: 'Save category' }))
    expect(await within(us).findByRole('button', { name: /^Pets/ })).toBeInTheDocument()
  })

  it('has the small categories of Us under their big one, to edit and add to', async () => {
    const user = userEvent.setup()
    await renderSettings()
    const us = within(screen.getByRole('region', { name: 'Us' }))
    await user.click(us.getByRole('button', { name: 'Ramen' }))
    const sheet = await screen.findByRole('dialog', { name: 'Edit category' })
    expect(within(sheet).getByLabelText('Inside')).toHaveDisplayValue('Food')
    await user.keyboard('{Escape}')
    await user.click(us.getByRole('button', { name: 'Add a small category in Travel' }))
    const added = await screen.findByRole('dialog', { name: 'New category' })
    expect(within(added).getByLabelText('Inside')).toHaveDisplayValue('Travel')
  })

  it('opens a category to edit it', async () => {
    const user = userEvent.setup()
    await renderSettings()
    const mine = screen.getByRole('region', { name: 'Mine' })
    await user.click(within(mine).getByRole('button', { name: /^Food/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Edit category' })
    expect(within(sheet).getByLabelText('Name')).toHaveValue('Food')
  })

  it('starts empty once confirmed, and reloads the sample', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await renderSettings()
    await user.click(screen.getByRole('button', { name: 'Start empty' }))
    expect(await screen.findByText(/^None yet/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reload sample data' }))
    expect(toast).toHaveBeenCalledWith('Sample data loaded')
    expect(await screen.findByText('grab trip → Transport')).toBeInTheDocument()
  })

  it('files a feedback note against the Money screen seen last', async () => {
    const user = userEvent.setup()
    rememberScreen('money', '/money/scan')
    await renderSettings()
    const feedback = screen.getByRole('region', { name: 'Feedback' })
    await user.click(within(feedback).getByRole('button', { name: 'Write a note' }))
    expect(screen.getByRole('combobox', { name: 'About' })).toHaveValue('/money/scan')
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Let me split by percent')
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    await waitFor(() =>
      expect(getFeedbackStore('money').getSnapshot().notes).toMatchObject([
        { appSlug: 'money', screen: '/money/scan', body: 'Let me split by percent' },
      ]),
    )
  })

  it('hides the test-data buttons when Money keeps real data', async () => {
    const app = createMockMoneyContainer('sample', today)
    render(
      <MoneyStore
        start="sample"
        today={today}
        actions={{
          ...app,
          getOverview: ({ month }) => app.getOverview({ month, today }),
        }}
      >
        <MoneySettingsScreen />
      </MoneyStore>,
    )
    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    expect(screen.queryByRole('button', { name: 'Start empty' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reload sample data' })).not.toBeInTheDocument()
  })
})

it('has no Appearance card: the sun and moon pill picks light or dark', async () => {
  localStorage.setItem('theme:money', 'dark')
  const themeServer: ThemeServer = {
    load: vi.fn(async () => ({ ok: true as const, value: null })),
    save: vi.fn(async () => ({ ok: true as const, value: null })),
  }
  render(
    <AppTheme slug="money" themeServer={themeServer}>
      <MoneyStore start="sample" today={today}>
        <MoneySettingsScreen />
      </MoneyStore>
    </AppTheme>,
  )
  expect((await screen.findAllByRole('heading')).length).toBeGreaterThan(0)
  expect(screen.queryByRole('heading', { name: 'Appearance' })).not.toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'Follow my phone' })).not.toBeInTheDocument()
  localStorage.clear()
})

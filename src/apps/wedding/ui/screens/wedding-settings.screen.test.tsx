import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme } from '@/lib/ui/app-theme'
import { rememberScreen } from '@/lib/feedback/feedback-screen'
import { getFeedbackStore, startSampleFeedback } from '@/lib/feedback/use-feedback.hook'
import { toast } from '@/lib/ui/toast'
import { WeddingStore } from '../components/wedding-store.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { toSettings, WeddingSettingsScreen } from './wedding-settings.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())

beforeEach(async () => {
  vi.clearAllMocks()
  sessionStorage.clear()
  await startSampleFeedback('empty').ready()
})

const Saved = () => {
  const { data } = useWeddingStore()
  const { weddingDate, budgetCents, defaultTableSeats, replyBy } = data.settings
  return (
    <>
      <p data-testid="saved">{`${weddingDate}|${budgetCents}|${defaultTableSeats}|${data.invites.length}`}</p>
      <p data-testid="reply-by">{replyBy ?? 'none'}</p>
    </>
  )
}

const renderSettings = async () => {
  render(
    <WeddingStore start="sample">
      <WeddingSettingsScreen />
      <Saved />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { level: 1, name: 'Settings' })
}

it('reads the settings form', () => {
  expect(toSettings('2030-06-06', '8,000', 8)).toEqual({
    weddingDate: '2030-06-06',
    budgetCents: 800_000,
    defaultTableSeats: 8,
    dinnerPaxLimit: null,
    replyBy: null,
  })
  expect(toSettings('', ' ', 6)).toEqual({
    weddingDate: null,
    budgetCents: null,
    defaultTableSeats: 6,
    dinnerPaxLimit: null,
    replyBy: null,
  })
  expect(toSettings('', '', 6, 180)).toMatchObject({ dinnerPaxLimit: 180 })
  expect(toSettings('', '', 6, null, '2030-03-31')).toMatchObject({ replyBy: '2030-03-31' })
  expect(toSettings('', 'lots', 6)).toBeNull()
})

it('changes the date, budget and table size', async () => {
  await renderSettings()
  expect(screen.getByLabelText('Wedding date')).toHaveValue('2030-06-06')
  expect(screen.getByLabelText('Budget (optional)')).toHaveValue('8000')
  fireEvent.change(screen.getByLabelText('Wedding date'), { target: { value: '2030-07-04' } })
  fireEvent.change(screen.getByLabelText('Budget (optional)'), { target: { value: '9500.50' } })
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Default seats per table' })).getByRole('button', {
      name: 'More seats',
    }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await vi.waitFor(() =>
    expect(screen.getByTestId('saved')).toHaveTextContent('2030-07-04|950050|7|12'),
  )
  expect(toast).toHaveBeenCalledWith('Settings saved')
})

it('sets the reply-by date, with what it means for guests', async () => {
  await renderSettings()
  const field = screen.getByLabelText('Reply by')
  expect(field).toHaveAccessibleDescription('Guests can change their answers until this day.')
  fireEvent.change(field, { target: { value: '2030-03-31' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await vi.waitFor(() => expect(screen.getByTestId('reply-by')).toHaveTextContent('2030-03-31'))
  await vi.waitFor(() =>
    expect(screen.getByRole('button', { name: 'Save settings' })).toBeEnabled(),
  )
  fireEvent.change(screen.getByLabelText('Reply by'), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await vi.waitFor(() => expect(screen.getByTestId('reply-by')).toHaveTextContent('none'))
})

it('turns down a budget that is not a number', async () => {
  await renderSettings()
  fireEvent.change(screen.getByLabelText('Budget (optional)'), { target: { value: 'lots' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter the budget as a number')
})

it('starts the sample planner again, or empty', async () => {
  await renderSettings()
  fireEvent.click(screen.getByRole('button', { name: 'Start empty' }))
  await vi.waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('null|null|6|0'))
  fireEvent.click(await screen.findByRole('button', { name: 'Reset sample' }))
  await vi.waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('|12'))
})

it('files a feedback note against the screen seen before Settings', async () => {
  vi.useRealTimers()
  const user = userEvent.setup()
  rememberScreen('wedding', '/wedding/seating')
  await renderSettings()
  const feedback = screen.getByRole('region', { name: 'Feedback' })
  await user.click(within(feedback).getByRole('button', { name: 'Write a note' }))
  expect(screen.getByRole('combobox', { name: 'About' })).toHaveValue('/wedding/seating')
  await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Let me drag guests')
  await user.click(screen.getByRole('button', { name: 'Save note' }))
  await waitFor(() =>
    expect(getFeedbackStore('wedding').getSnapshot().notes).toMatchObject([
      { appSlug: 'wedding', screen: '/wedding/seating', body: 'Let me drag guests' },
    ]),
  )
})

it('lets each person go back to following the phone from Settings', async () => {
  localStorage.setItem('theme:wedding', 'dark')
  const themeServer: ThemeServer = {
    load: vi.fn(async () => ({ ok: true as const, value: null })),
    save: vi.fn(async () => ({ ok: true as const, value: null })),
  }
  render(
    <AppTheme slug="wedding" themeServer={themeServer}>
      <WeddingStore start="sample">
        <WeddingSettingsScreen />
      </WeddingStore>
    </AppTheme>,
  )
  expect(await screen.findByRole('heading', { name: 'Appearance' })).toBeInTheDocument()
  const follow = screen.getByRole('switch', { name: 'Follow my phone' })
  expect(follow).not.toBeChecked()
  await userEvent.click(follow)
  expect(document.documentElement).not.toHaveAttribute('data-theme')
  expect(themeServer.save).toHaveBeenCalledWith('wedding', 'system')
  localStorage.clear()
})

it('saves the dinner limit, and turns down one that is not a number of people', async () => {
  await renderSettings()
  const limit = screen.getByLabelText('Dinner limit, in people (optional)')
  fireEvent.change(limit, { target: { value: 'about 180' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter the dinner limit')
  fireEvent.change(limit, { target: { value: '180' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Settings saved'))
})

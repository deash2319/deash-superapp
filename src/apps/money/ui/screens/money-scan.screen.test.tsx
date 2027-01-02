import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Activity } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockMoneyContainer } from '../../server/money.container'
import { MoneyStore } from '../components/money-store.component'
import { MoneyScanScreen } from './money-scan.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))
// jsdom has no camera and draws no pictures; both have their own tests.
const shrinkPhoto = vi.hoisted(() => vi.fn())
vi.mock('../hooks/use-money-receipt-photo.hook', () => ({
  useMoneyReceiptPhoto: () => shrinkPhoto,
}))

const today = new Date(2026, 11, 20, 12)
const photo = new File(['receipt'], 'receipt.jpg', { type: 'image/jpeg' })

const renderScan = async () => {
  const shown = (mode: 'visible' | 'hidden') => <Activity mode={mode}>{tree}</Activity>
  const app = createMockMoneyContainer('sample', today)
  const look = () => app.getOverview({ month: '2026-12', today })
  const tree = (
    <MoneyStore
      start="sample"
      today={today}
      actions={{ ...app, getOverview: look }}
      reader={async () => ({
        ok: true,
        value: {
          description: 'Jumbo Seafood',
          servicePercent: 10,
          gstPercent: 9,
          lines: [
            { name: 'Chilli crab', amountCents: 6800 },
            { name: 'Beer', amountCents: 1400 },
          ],
        },
      })}
    >
      <MoneyScanScreen />
    </MoneyStore>
  )
  const { rerender } = render(shown('visible'))
  await screen.findByRole('heading', { level: 1, name: 'Scan a receipt' })
  return { look, show: (mode: 'visible' | 'hidden') => rerender(shown(mode)) }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('scrollTo', vi.fn())
  shrinkPhoto.mockResolvedValue({ mimeType: 'image/jpeg', base64: 'abcd' })
})

describe('MoneyScanScreen', () => {
  it('reads a photo, splits it with the two of you, and puts it in Us', async () => {
    const user = userEvent.setup()
    const { look } = await renderScan()
    await user.upload(screen.getByLabelText('Receipt photo'), photo)
    expect(await screen.findByLabelText('Where')).toHaveValue('Jumbo Seafood')
    await user.click(screen.getByRole('button', { name: 'Next: who had what' }))
    const beer = within(screen.getByRole('group', { name: 'Who had Beer' }))
    await user.click(beer.getByRole('button', { name: 'You' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Jumbo Seafood saved' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Friends/ })).not.toBeInTheDocument()
    const saved = (await look()).us.expenses.find(({ servicePercent }) => servicePercent)
    expect(saved).toMatchObject({ amountCents: 9832, otherOwesCents: 5755 })
    expect(saved?.items).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Scan another' }))
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeInTheDocument()
  })

  it('is ready for the next receipt after you left, and keeps one you were typing', async () => {
    const user = userEvent.setup()
    const { show } = await renderScan()
    await user.click(screen.getByRole('button', { name: 'Type items' }))
    await user.type(screen.getByLabelText('Where'), 'Kopi')
    show('hidden')
    show('visible')
    expect(screen.getByLabelText('Where')).toHaveValue('Kopi')
    await user.type(screen.getByLabelText('Item 1'), 'Kopi')
    await user.type(screen.getByLabelText('Item 1 price'), '2')
    await user.click(screen.getByRole('button', { name: 'Next: who had what' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Kopi saved' })).toHaveFocus()
    show('hidden')
    show('visible')
    expect(screen.getByRole('heading', { level: 1, name: 'Scan a receipt' })).toBeInTheDocument()
  })

  it('starts with an empty line to type items in, and asks before leaving it', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await renderScan()
    await user.click(screen.getByRole('button', { name: 'Type items' }))
    expect(screen.getByLabelText('Item 1')).toHaveValue('')
    const back = screen.getByRole('button', { name: 'Back to the camera' })
    await user.click(back)
    expect(screen.getByLabelText('Item 1')).toBeInTheDocument()
    confirm.mockReturnValue(true)
    await user.click(back)
    expect(screen.getByRole('heading', { level: 1, name: 'Scan a receipt' })).toBeInTheDocument()
  })

  it('says so when the picked file cannot be opened as a photo', async () => {
    const user = userEvent.setup()
    shrinkPhoto.mockResolvedValue(null)
    await renderScan()
    await user.upload(screen.getByLabelText('Receipt photo'), photo)
    expect(toast.error).toHaveBeenCalledWith(
      'Could not open that photo. Try another one, or type the items in.',
    )
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeEnabled()
  })
})

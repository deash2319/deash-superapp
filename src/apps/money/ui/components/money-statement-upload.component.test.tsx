import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { importMessage, MoneyStatementUpload } from './money-statement-upload.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const STATEMENT = [
  'Date,Description,Amount',
  '15/12/2026,KOPITIAM,4.50',
  '16/12/2026,TOAST BOX,8.40',
]

const renderUpload = async () => {
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyStatementUpload />
    </MoneyStore>,
  )
  return screen.findByLabelText('Statement file')
}

beforeEach(() => {
  vi.mocked(toast).mockClear()
  vi.mocked(toast.error).mockClear()
})

describe('MoneyStatementUpload', () => {
  it('adds the charges, and skips them when the same file comes again', async () => {
    const user = userEvent.setup()
    const input = await renderUpload()
    const file = () => new File([STATEMENT.join('\n')], 'december.csv', { type: 'text/csv' })
    await user.upload(input, file())
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Added 2 charges'))
    await user.upload(input, file())
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Added 0 charges, 2 already here'))
  })

  it('asks for a CSV when given another kind of file', async () => {
    const user = userEvent.setup({ applyAccept: false })
    const input = await renderUpload()
    await user.upload(input, new File(['%PDF'], 'december.pdf', { type: 'application/pdf' }))
    expect(toast.error).toHaveBeenCalledWith(
      'Export the statement as CSV from your bank, then upload that.',
    )
  })

  it('has a button that opens the file picker', async () => {
    await renderUpload()
    expect(screen.getByRole('button', { name: 'Upload statement (CSV)' })).toBeInTheDocument()
  })
})

describe('importMessage', () => {
  it('says what was added and what was left out', () => {
    expect(importMessage({ added: 3, sorted: 1, alreadyThere: 2, skippedPayments: 1 })).toBe(
      'Added 3 charges, 1 sorted by your rules, 2 already here, 1 card payment left out',
    )
    expect(importMessage({ added: 1, sorted: 0, alreadyThere: 0, skippedPayments: 2 })).toBe(
      'Added 1 charge, 2 card payments left out',
    )
  })
})

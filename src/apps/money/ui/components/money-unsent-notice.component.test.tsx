import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MoneyUnsentNotice } from './money-unsent-notice.component'

const renderNotice = (props: Partial<Parameters<typeof MoneyUnsentNotice>[0]> = {}) => {
  const handlers = { onRetry: vi.fn(), onDiscard: vi.fn() }
  render(
    <MoneyUnsentNotice
      error="save-failed"
      partnerName="Mei"
      theirs={null}
      isNew={false}
      {...handlers}
      {...props}
    />,
  )
  return handlers
}

describe('MoneyUnsentNotice', () => {
  it('asks to try again, or to drop the change to a saved bill', async () => {
    const user = userEvent.setup()
    const { onRetry, onDiscard } = renderNotice()
    expect(screen.getByText(/not saved yet/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Discard my change' }))
    expect(onDiscard).toHaveBeenCalledOnce()
  })

  it('leaves throwing away a new bill to Delete', () => {
    renderNotice({ isNew: true })
    expect(screen.queryByRole('button', { name: 'Discard my change' })).not.toBeInTheDocument()
  })

  it('says what was wrong with a bill the rules refuse', () => {
    renderNotice({ error: 'invalid-input' })
    expect(screen.getByText(/such as a category that was removed/)).toBeInTheDocument()
  })

  it('shows what the other person made of it, and lets the person choose', async () => {
    const user = userEvent.setup()
    const { onRetry, onDiscard } = renderNotice({
      error: 'changed-meanwhile',
      theirs: '$200.00. You paid, Mei owes $100.00',
    })
    expect(screen.getByText(/Mei changed this bill too/)).toHaveTextContent(
      'It is now $200.00. You paid, Mei owes $100.00.',
    )
    await user.click(screen.getByRole('button', { name: 'Save mine' }))
    expect(onRetry).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Keep Mei’s' }))
    expect(onDiscard).toHaveBeenCalledOnce()
  })
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HubAskForm } from './hub-ask-form.component'

const box = () => screen.getByRole('textbox', { name: 'Your question' })
const send = () => screen.getByRole('button', { name: 'Send' })

describe('HubAskForm', () => {
  it('sends the trimmed question and clears the box', async () => {
    const onSend = vi.fn()
    render(<HubAskForm isPending={false} onSend={onSend} />)

    await userEvent.type(box(), '  Which tray?  ')
    await userEvent.click(send())

    expect(onSend).toHaveBeenCalledWith('Which tray?')
    expect(box()).toHaveValue('')
  })

  it('cannot send an empty question', async () => {
    const onSend = vi.fn()
    render(<HubAskForm isPending={false} onSend={onSend} />)

    expect(send()).toBeDisabled()
    await userEvent.type(box(), '   {Enter}')
    expect(onSend).not.toHaveBeenCalled()
  })

  it('waits while an answer is coming', async () => {
    const onSend = vi.fn()
    render(<HubAskForm isPending onSend={onSend} />)

    await userEvent.type(box(), 'Next?{Enter}')

    expect(send()).toBeDisabled()
    expect(onSend).not.toHaveBeenCalled()
  })

  it('caps questions at 500 characters', () => {
    render(<HubAskForm isPending={false} onSend={vi.fn()} />)
    expect(box()).toHaveAttribute('maxLength', '500')
  })
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createFakePhone } from '../../../test/push-phone-fake'
import { PushEntry } from './push-entry'
import type { PushServer } from './use-push.hook'

vi.mock('./push.actions', () => ({
  savePushSubscription: vi.fn(),
  removePushSubscription: vi.fn(),
}))

const okServer = (): PushServer => ({
  save: vi.fn(async () => ({ ok: true as const, value: null })),
  remove: vi.fn(async () => ({ ok: true as const, value: null })),
})

const renderEntry = (
  phone = createFakePhone(),
  {
    onSendTest,
    publicKey = 'AQID',
  }: { onSendTest?: () => Promise<boolean>; publicKey?: string } = {},
) =>
  render(
    <PushEntry
      appSlug="aligner"
      description="A nudge when your aligners have been out for 30 minutes and an hour."
      onSendTest={onSendTest}
      publicKey={publicKey}
      server={okServer()}
      browser={() => phone.browser}
    />,
  )

describe('PushEntry', () => {
  it('turns reminders on with one tap', async () => {
    renderEntry()
    expect(screen.getByText(/out for 30 minutes/)).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'Turn on reminders' }))
    expect(await screen.findByText('Reminders are on for this phone.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Turn off reminders' })).toBeInTheDocument()
  })

  it('turns reminders off again', async () => {
    renderEntry(createFakePhone({ subscribed: true, permission: 'granted' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Turn off reminders' }))
    expect(await screen.findByRole('button', { name: 'Turn on reminders' })).toBeInTheDocument()
  })

  it('tells iPhone Safari to add the app to the Home Screen first', async () => {
    renderEntry(createFakePhone({ hasPush: false, installed: false }))
    expect(await screen.findByText(/add this app to your Home Screen first/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('explains how to unblock notifications', async () => {
    renderEntry(createFakePhone({ permission: 'denied' }))
    expect(await screen.findByText(/blocked for this app/)).toBeInTheDocument()
  })

  it('says when the server has no keys yet', async () => {
    renderEntry(createFakePhone(), { publicKey: '' })
    expect(await screen.findByText(/aren't set up on the server yet/)).toBeInTheDocument()
  })

  it('sends a test and says whether it went', async () => {
    const onSendTest = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    renderEntry(createFakePhone({ subscribed: true, permission: 'granted' }), { onSendTest })
    const button = await screen.findByRole('button', { name: 'Send a test' })
    await userEvent.click(button)
    expect(await screen.findByRole('status')).toHaveTextContent('Sent.')
    await userEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent("didn't send")
  })

  it('offers no test without a sender', async () => {
    renderEntry(createFakePhone({ subscribed: true, permission: 'granted' }))
    await screen.findByText('Reminders are on for this phone.')
    expect(screen.queryByRole('button', { name: 'Send a test' })).not.toBeInTheDocument()
  })
})

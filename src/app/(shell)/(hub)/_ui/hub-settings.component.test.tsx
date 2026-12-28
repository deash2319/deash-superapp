import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetHubLook, type SaveHubLook } from '@/lib/hub-prefs/use-hub-look.hook'
import { HubSettings } from './hub-settings.component'

const saved = () => vi.fn<SaveHubLook>().mockResolvedValue({ ok: true, value: null })
const styleOf = (screenName: string) =>
  within(screen.getByRole('group', { name: `Style on ${screenName}` }))

beforeEach(() => {
  localStorage.clear()
  resetHubLook()
})

describe('HubSettings', () => {
  it('starts on Classic for both screens, with nothing about glass to set', () => {
    render(<HubSettings save={saved()} />)
    expect(styleOf('laptop').getByRole('radio', { name: 'Classic' })).toBeChecked()
    expect(styleOf('phone').getByRole('radio', { name: 'Classic' })).toBeChecked()
    expect(screen.queryByRole('group', { name: 'Glass backdrop' })).not.toBeInTheDocument()
  })

  it('sets one screen without touching the other', async () => {
    const save = saved()
    render(<HubSettings save={save} />)
    await userEvent.click(styleOf('laptop').getByRole('radio', { name: 'Glass' }))
    expect(save).toHaveBeenCalledWith({ laptopStyle: 'glass' })
    expect(styleOf('phone').getByRole('radio', { name: 'Classic' })).toBeChecked()
  })

  it('then offers the backdrops, what falls, and the photo’s credit', async () => {
    const save = saved()
    render(<HubSettings save={save} />)
    await userEvent.click(styleOf('phone').getByRole('radio', { name: 'Glass' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Blossom hills' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Rain' }))
    expect(save.mock.calls.slice(1)).toEqual([[{ backdrop: 'blossom' }], [{ effect: 'rain' }]])
    expect(screen.getByText(/rjshade/)).toBeInTheDocument()
  })

  it('says when saving did not work', async () => {
    render(<HubSettings save={vi.fn<SaveHubLook>().mockRejectedValue(new Error('offline'))} />)
    await userEvent.click(styleOf('laptop').getByRole('radio', { name: 'Glass' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("didn't work")
  })
})

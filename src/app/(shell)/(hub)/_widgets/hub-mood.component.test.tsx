import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HubMood } from './hub-mood.component'

const toast = vi.hoisted(() => ({ error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const face = (name: string) => screen.getByRole('button', { name })
const saved = () => vi.fn().mockResolvedValue({ ok: true, value: null })
beforeEach(() => toast.error.mockClear())

describe('HubMood', () => {
  it('picks a face, changes it, and clears it when tapped again', async () => {
    const save = saved()
    render(<HubMood own={null} other={{ name: 'Alex', mood: 4 }} save={save} />)
    expect(screen.getByText('Alex: good')).toBeInTheDocument()
    await userEvent.click(face('Low'))
    expect(face('Low')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(face('Great'))
    expect(face('Low')).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(face('Great'))
    expect(face('Great')).toHaveAttribute('aria-pressed', 'false')
    expect(save.mock.calls).toEqual([[2], [5], [null]])
  })

  it('goes back to what it was when saving failed', async () => {
    const save = vi.fn().mockRejectedValue(new Error('offline'))
    render(<HubMood own={3} other={null} save={save} />)
    await userEvent.click(face('Rough'))
    expect(face('Okay')).toHaveAttribute('aria-pressed', 'true')
    expect(toast.error).toHaveBeenCalledOnce()
  })

  it('saves one tap at a time', async () => {
    const answers: ((value: { ok: true; value: null }) => void)[] = []
    const save = vi.fn(
      () => new Promise<{ ok: true; value: null }>((resolve) => answers.push(resolve)),
    )
    render(<HubMood own={null} other={null} save={save} />)
    await userEvent.click(face('Good'))
    await userEvent.click(face('Low'))
    expect(save).toHaveBeenCalledOnce()
    await act(async () => answers[0]?.({ ok: true, value: null }))
    expect(face('Good')).toHaveAttribute('aria-pressed', 'true')
  })

  it('takes a face picked on another device, and says when the other person has none', () => {
    const { rerender } = render(
      <HubMood own={null} other={{ name: 'Alex', mood: null }} save={saved()} />,
    )
    expect(screen.getByText("Alex hasn't said yet")).toBeInTheDocument()
    rerender(<HubMood own={2} other={{ name: 'Alex', mood: null }} save={saved()} />)
    expect(face('Low')).toHaveAttribute('aria-pressed', 'true')
  })
})

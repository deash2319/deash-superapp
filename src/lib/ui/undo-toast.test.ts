import { expect, it, vi } from 'vitest'
import { toast } from './toast'
import { toastWithUndo } from './undo-toast'

vi.mock('./toast', () => ({ toast: vi.fn() }))

it('says what happened, with an Undo that runs once pressed', () => {
  const undo = vi.fn()
  toastWithUndo('Deleted dinner', undo)
  expect(toast).toHaveBeenCalledWith('Deleted dinner', {
    action: { label: 'Undo', onClick: expect.any(Function) },
  })
  expect(undo).not.toHaveBeenCalled()
  const [, options] = vi.mocked(toast).mock.calls[0] ?? []
  ;(options as unknown as { action: { onClick: () => void } }).action.onClick()
  expect(undo).toHaveBeenCalledOnce()
})

import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingGuestForm } from './wedding-guest-form.component'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

// The form's fields and saving are covered in wedding-guest-form.screen.test.tsx.
it('in a panel, tells when it holds typing, and Cancel closes it', async () => {
  const onDone = vi.fn()
  const onDirtyChange = vi.fn()
  render(
    <WeddingStore start="sample">
      <WeddingGuestForm
        invite={null}
        people={[]}
        onDone={onDone}
        onDirtyChange={onDirtyChange}
        placement="panel"
      />
    </WeddingStore>,
  )
  const name = await screen.findByLabelText('Name')
  // The effect that tells runs after the form shows, so wait for it.
  await vi.waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false))
  fireEvent.change(name, { target: { value: 'Zoey' } })
  await vi.waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true))
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onDone).toHaveBeenCalled()
})

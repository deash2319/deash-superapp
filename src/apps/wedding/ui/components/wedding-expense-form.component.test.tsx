import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingExpenseForm } from './wedding-expense-form.component'
import { WeddingStore } from './wedding-store.component'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

// The form's fields and saving are covered in wedding-expense-form.screen.test.tsx.
it('in a panel, tells when it holds typing, and Cancel closes it', async () => {
  const onDone = vi.fn()
  const onDirtyChange = vi.fn()
  render(
    <WeddingStore start="sample">
      <WeddingExpenseForm
        expense={null}
        onDone={onDone}
        onDirtyChange={onDirtyChange}
        placement="panel"
      />
    </WeddingStore>,
  )
  const field = await screen.findByLabelText('What it is for')
  await vi.waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false))
  fireEvent.change(field, { target: { value: 'Cake' } })
  await vi.waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true))
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onDone).toHaveBeenCalled()
})

import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingStore } from './wedding-store.component'
import { WeddingTableForm } from './wedding-table-form.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

// The form's fields and saving are covered in wedding-table-form.screen.test.tsx.
it('in a panel, tells when it holds typing, and Cancel closes it', async () => {
  const onDone = vi.fn()
  const onDirtyChange = vi.fn()
  render(
    <WeddingStore start="sample">
      <WeddingTableForm
        table={null}
        onDone={onDone}
        onDirtyChange={onDirtyChange}
        placement="panel"
      />
    </WeddingStore>,
  )
  const name = await screen.findByLabelText('Table name')
  await vi.waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false))
  fireEvent.change(name, { target: { value: 'Head table' } })
  await vi.waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true))
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onDone).toHaveBeenCalled()
})

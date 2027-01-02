import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { FriendRemoveSheet } from './fitness-friend-remove-sheet.component'

const ANT = { id: 'f1', name: 'Ant' }

it('says what removing does, then removes', async () => {
  const onRemove = vi.fn(async () => true)
  const onClose = vi.fn()
  render(<FriendRemoveSheet friend={ANT} onRemove={onRemove} onClose={onClose} />)
  expect(screen.getByRole('dialog', { name: 'Ant' })).toHaveTextContent(/both of you/)
  fireEvent.click(screen.getByRole('button', { name: 'Remove Ant' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(onRemove).toHaveBeenCalledWith('f1')
})

it('stays open when it failed', async () => {
  const error = vi.spyOn(toast, 'error').mockReturnValue(1)
  const onClose = vi.fn()
  render(<FriendRemoveSheet friend={ANT} onRemove={async () => false} onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: 'Remove Ant' }))
  await waitFor(() => expect(error).toHaveBeenCalled())
  expect(onClose).not.toHaveBeenCalled()
})

it('is closed without a friend', () => {
  render(<FriendRemoveSheet friend={null} onRemove={async () => true} onClose={() => {}} />)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

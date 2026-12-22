import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { peopleText, takenText, WeddingGroupEditor } from './wedding-group-editor.component'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const group = { id: 'g', name: 'Work', kind: 'circle' as const, position: 0 }

it('words counts and taken names', () => {
  expect(peopleText(1)).toBe('1 person')
  expect(peopleText(3)).toBe('3 people')
  expect(takenText('work', [group])).toBe('There’s already a group called Work.')
  expect(takenText('Uni', [group])).toBeNull()
})

it('tells when the name or kind differ from the saved ones', async () => {
  const onDirtyChange = vi.fn()
  render(
    <WeddingStore start="sample">
      <WeddingGroupEditor
        group={group}
        others={[]}
        count={4}
        onDone={() => {}}
        onDirtyChange={onDirtyChange}
      />
    </WeddingStore>,
  )
  const role = await screen.findByRole('button', { name: 'Role' })
  await vi.waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false))
  fireEvent.click(role)
  await vi.waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true))
})

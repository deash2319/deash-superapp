import { fireEvent, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useNookLibrary } from '../hooks/use-nook-library.hook'
import { renderNook } from '../nook-test-kit'
import { listColour, NookListSheet } from './nook-list-sheet.component'

const Names = () => (
  <p>
    {useNookLibrary()
      .lists.map((list) => `${list.name}:${list.colour}`)
      .join(' ')}
  </p>
)

it('makes a list with a name and a colour', async () => {
  const onClose = vi.fn()
  await renderNook(
    <>
      <NookListSheet list={null} isOpen onClose={onClose} />
      <Names />
    </>,
    { start: 'empty' },
  )
  expect(screen.getByRole('button', { name: 'Make list' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Beach' } })
  fireEvent.click(screen.getByRole('radio', { name: 'Yellow' }))
  fireEvent.click(screen.getByRole('button', { name: 'Make list' }))
  expect(await screen.findByText('Beach:sun')).toBeInTheDocument()
  expect(onClose).toHaveBeenCalled()
})

it('takes its colours from the theme', () => expect(listColour('sea')).toBe('var(--nook-list-sea)'))

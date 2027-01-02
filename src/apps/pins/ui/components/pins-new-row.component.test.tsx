import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { usePinsStore } from '../hooks/use-pins-store.hook'
import { renderPins, SAMPLE } from '../pins-test-kit'
import { PinsNewRow } from './pins-new-row.component'

vi.mock('@/lib/ui/undo-toast', () => ({ toastWithUndo: vi.fn() }))
const onDirty = vi.fn()
beforeEach(() => onDirty.mockReset())

const Row = () => {
  const { data } = usePinsStore()
  const place = data.places.find(({ id }) => id === SAMPLE.waiting)!
  return (
    <>
      <ul>
        <PinsNewRow
          place={place}
          stills={data.stills}
          links={data.links.filter(({ placeId }) => placeId === place.id)}
          onDirty={onDirty}
        />
      </ul>
      <p>{`${place.name} is ${place.status}`}</p>
    </>
  )
}

it('shows what to check, and opens every field', async () => {
  const user = userEvent.setup()
  await renderPins(<Row />)
  expect(screen.getByText('Kallang, $20–40')).toBeVisible()
  expect(screen.getByText('Not sure about the price')).toBeVisible()
  const toggle = screen.getByRole('button', { expanded: false })
  await user.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByLabelText('Address')).toBeVisible()
  expect(
    within(screen.getByRole('listitem')).getByRole('link', { name: '@someone.eats' }),
  ).toHaveAttribute('href', 'https://www.instagram.com/reel/sample7/')
})

it('approves with what was typed', async () => {
  const user = userEvent.setup()
  await renderPins(<Row />)
  await user.click(screen.getByRole('button', { expanded: false }))
  await user.type(screen.getByLabelText('Name'), ' Garden')
  expect(onDirty).toHaveBeenLastCalledWith(SAMPLE.waiting, true)
  await user.click(screen.getByRole('button', { name: 'Approve Halcyon' }))
  expect(await screen.findByText('Halcyon Garden is approved')).toBeVisible()
})

it('does not approve what cannot be read, and opens to show why', async () => {
  const user = userEvent.setup()
  await renderPins(<Row />)
  const toggle = screen.getByRole('button', { expanded: false })
  await user.click(toggle)
  await user.clear(screen.getByLabelText('Name'))
  await user.click(toggle)
  await user.click(screen.getByRole('button', { name: 'Approve Halcyon' }))
  expect(await screen.findByText('Give it a name.')).toBeVisible()
  expect(screen.getByText('Halcyon is waiting')).toBeVisible()
})

it('rejects', async () => {
  const user = userEvent.setup()
  await renderPins(<Row />)
  await user.click(screen.getByRole('button', { expanded: false }))
  await user.click(screen.getByRole('button', { name: 'Reject' }))
  await waitFor(() => expect(screen.getByText('Halcyon is rejected')).toBeVisible())
})

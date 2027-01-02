import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { renderPins, SAMPLE } from '../pins-test-kit'
import { usePinsPlaceForm } from './use-pins-place-form.hook'
import { usePinsStore } from './use-pins-store.hook'

const Probe = ({ onSaved }: { onSaved: (name: string | undefined) => void }) => {
  const place = usePinsStore().data.places.find(({ id }) => id === SAMPLE.waiting)!
  const { form, set, save, reset, isDirty, problems } = usePinsPlaceForm(place)
  return (
    <>
      <input aria-label="Name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
      <p>{`${place.name}, ${isDirty ? 'changed' : 'same'}, ${problems.join()}`}</p>
      <button onClick={() => void save().then((saved) => onSaved(saved?.name))}>Save</button>
      <button onClick={reset}>Reset</button>
    </>
  )
}

it('saves what was typed, and then follows the place again', async () => {
  const user = userEvent.setup()
  const onSaved = vi.fn()
  await renderPins(<Probe onSaved={onSaved} />)
  const name = screen.getByLabelText('Name')
  await user.type(name, ' Cafe')
  expect(screen.getByText('Halcyon, changed,')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Halcyon Cafe, same,')).toBeVisible()
  expect(onSaved).toHaveBeenCalledWith('Halcyon Cafe')
})

it('says what needs another look, and keeps what was typed', async () => {
  const user = userEvent.setup()
  const onSaved = vi.fn()
  await renderPins(<Probe onSaved={onSaved} />)
  await user.clear(screen.getByLabelText('Name'))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Halcyon, changed, name')).toBeVisible()
  expect(onSaved).toHaveBeenCalledWith(undefined)
  await user.click(screen.getByRole('button', { name: 'Reset' }))
  expect(screen.getByLabelText('Name')).toHaveValue('Halcyon')
})

it('keeps what was typed when saving fails', async () => {
  const user = userEvent.setup()
  const editPlace = async () => ({ ok: false as const, error: 'changed-meanwhile' as const })
  await renderPins(<Probe onSaved={vi.fn()} />, { client: { editPlace } })
  await user.type(screen.getByLabelText('Name'), '!')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Halcyon, changed,')).toBeVisible()
  expect(screen.getByLabelText('Name')).toHaveValue('Halcyon!')
})

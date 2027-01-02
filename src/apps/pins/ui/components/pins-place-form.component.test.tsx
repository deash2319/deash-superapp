import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { usePinsPlaceForm } from '../hooks/use-pins-place-form.hook'
import { usePinsStore } from '../hooks/use-pins-store.hook'
import { renderPins, SAMPLE } from '../pins-test-kit'
import { PinsPlaceForm } from './pins-place-form.component'

const Form = ({ id }: { id: string }) => {
  const place = usePinsStore().data.places.find((other) => other.id === id)!
  const state = usePinsPlaceForm(place)
  return (
    <>
      <PinsPlaceForm place={place} state={state} />
      <button onClick={() => void state.save()}>Save</button>
      <p>{`${place.kind}, ${place.area}, ${place.priceLowCents}, ${JSON.stringify(place.hours)}`}</p>
    </>
  )
}

it('corrects any part of a place', async () => {
  const user = userEvent.setup()
  await renderPins(<Form id={SAMPLE.waiting} />)
  await user.clear(screen.getByLabelText('Price'))
  await user.type(screen.getByLabelText('Price'), '15')
  await user.selectOptions(screen.getByLabelText('Area'), 'Orchard')
  await user.selectOptions(screen.getByLabelText('Type'), 'Restaurant')
  const hours = screen.getByRole('group', { name: 'Hours' })
  await user.type(within(hours).getByLabelText('Mon'), 'closed')
  await user.type(within(hours).getByLabelText('Tue'), '8am-2:30pm')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(
    await screen.findByText(
      'restaurant, Orchard, 1500, {"mon":[],"tue":[{"open":"08:00","close":"14:30"}]}',
    ),
  ).toBeVisible()
})

it('says in words what cannot be read', async () => {
  const user = userEvent.setup()
  await renderPins(<Form id={SAMPLE.waiting} />)
  await user.type(screen.getByLabelText('Wed'), 'sometimes')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Write hours such as 8am–2:30pm')
})

it('asks for the city, and takes any area, abroad', async () => {
  await renderPins(<Form id={SAMPLE.seoul} />)
  expect(screen.getByLabelText('City')).toHaveValue('Seoul')
  expect(screen.getByLabelText('Area')).toHaveValue('Seongsu')
  expect(screen.getByText('KRW a person')).toBeVisible()
})

import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { EMPTY_ALIGNER_DATA } from '../aligner-mock.constants'
import { AlignerTestStore } from '../aligner-test-store.component'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerSetupScreen } from './aligner-setup.screen'

const Probe = () => {
  const { data } = useAlignerStore()
  return data.treatment ? <p>Tray {data.treatment.currentTray}</p> : <AlignerSetupScreen />
}

const renderSetup = () =>
  render(
    <AlignerTestStore data={EMPTY_ALIGNER_DATA}>
      <Probe />
    </AlignerTestStore>,
  )

it('starts a treatment from the form', () => {
  renderSetup()
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }))
  expect(screen.getByText('Tray 1')).toBeInTheDocument()
})

it('refuses a current tray past the total', () => {
  renderSetup()
  fireEvent.change(screen.getByLabelText('Current tray'), { target: { value: '30' } })
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }))
  expect(screen.getByRole('alert')).toHaveTextContent('The current tray cannot be past the total.')
})

it('can load the sample data instead', () => {
  renderSetup()
  fireEvent.click(screen.getByRole('button', { name: 'Load sample data instead' }))
  expect(screen.getByText('Tray 10')).toBeInTheDocument()
})

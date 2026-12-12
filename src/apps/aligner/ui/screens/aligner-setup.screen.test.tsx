import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerStore } from '../components/aligner-store.component'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerSetupScreen } from './aligner-setup.screen'

const Probe = () => {
  const { data } = useAlignerStore()
  return data.treatment ? <p>Tray {data.treatment.currentTray}</p> : <AlignerSetupScreen />
}

const renderSetup = () =>
  render(
    <AlignerStore start="empty">
      <Probe />
    </AlignerStore>,
  )

it('starts a treatment from the form', async () => {
  renderSetup()
  fireEvent.click(await screen.findByRole('button', { name: 'Start tracking' }))
  expect(await screen.findByText('Tray 1')).toBeInTheDocument()
})

it('refuses a current tray past the total', async () => {
  renderSetup()
  fireEvent.change(await screen.findByLabelText('Current tray'), { target: { value: '30' } })
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }))
  expect(screen.getByRole('alert')).toHaveTextContent('The current tray cannot be past the total.')
})

it('can load the sample data instead', async () => {
  renderSetup()
  fireEvent.click(await screen.findByRole('button', { name: 'Load sample data instead' }))
  expect(await screen.findByText('Tray 10')).toBeInTheDocument()
})

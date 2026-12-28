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

it('has no way back when there is nothing else to choose', async () => {
  renderSetup()
  await screen.findByRole('button', { name: 'Start tracking' })
  expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument()
})

it('goes back to the choice when someone else has a treatment to view', async () => {
  const ViewProbe = () => {
    const { view } = useAlignerStore()
    return view === 'setup' ? <AlignerSetupScreen /> : <p>View {view}</p>
  }
  render(
    <AlignerStore start="shared" view="setup">
      <ViewProbe />
    </AlignerStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Back' }))
  expect(await screen.findByText('View choose')).toBeInTheDocument()
})

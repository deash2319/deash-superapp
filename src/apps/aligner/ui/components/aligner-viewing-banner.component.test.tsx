import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerStore } from './aligner-store.component'
import { AlignerViewingBanner } from './aligner-viewing-banner.component'

const Probe = () => {
  const { view } = useAlignerStore()
  return (
    <>
      <p>View {view}</p>
      <AlignerViewingBanner />
    </>
  )
}

it('says whose progress is showing and that it is view only', async () => {
  render(
    <AlignerStore start="shared" view="shared">
      <Probe />
    </AlignerStore>,
  )
  const banner = (await screen.findByText("Viewing Alex's progress")).closest('[role=status]')
  expect(banner).toHaveTextContent("Viewing Alex's progress")
  expect(banner).toHaveTextContent('View only')
})

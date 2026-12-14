import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AlignerStore } from '../components/aligner-store.component'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerChooseScreen, sharedProgressLabel } from './aligner-choose.screen'

const Probe = () => {
  const { view, isReadOnly } = useAlignerStore()
  return (
    <>
      <p>View {view}</p>
      {isReadOnly && <p>Read only</p>}
      <AlignerChooseScreen />
    </>
  )
}

const renderChoose = (start: 'shared' | 'empty') =>
  render(
    <AlignerStore start={start} view="choose">
      <Probe />
    </AlignerStore>,
  )

describe('AlignerChooseScreen', () => {
  it("offers to start your own or to view the other wearer's progress by name", async () => {
    renderChoose('shared')
    expect(await screen.findByRole('button', { name: /Start your own/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /View Alex's progress/ })).toHaveTextContent(
      'View only',
    )
  })

  it('goes to setup when you start your own', async () => {
    renderChoose('shared')
    fireEvent.click(await screen.findByRole('button', { name: /Start your own/ }))
    expect(await screen.findByText('View setup')).toBeInTheDocument()
  })

  it('opens their progress read only when you choose to view it', async () => {
    renderChoose('shared')
    fireEvent.click(await screen.findByRole('button', { name: /View Alex's progress/ }))
    expect(await screen.findByText('Read only')).toBeInTheDocument()
  })

  it('only offers to start your own when nobody else has a treatment', async () => {
    renderChoose('empty')
    expect(await screen.findByRole('button', { name: /Start your own/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /View/ })).not.toBeInTheDocument()
  })
})

describe('sharedProgressLabel', () => {
  it('names the wearer, or says "their" when they have no name', () => {
    expect(sharedProgressLabel('Ash')).toBe("Ash's progress")
    expect(sharedProgressLabel(null)).toBe('their progress')
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { AlignerMockStart } from '../../server/aligner.container'
import { useAlignerStore, type AlignerView } from '../hooks/use-aligner-store.hook'
import { AlignerPersonSwitch, otherWearerLabel } from './aligner-person-switch.component'
import { AlignerStore } from './aligner-store.component'

const Probe = () => {
  const { view, isReadOnly } = useAlignerStore()
  return (
    <>
      <p>View {view}</p>
      <p>{isReadOnly ? 'Read only' : 'Can change'}</p>
      <AlignerPersonSwitch />
    </>
  )
}

const renderSwitch = (start: AlignerMockStart, view?: AlignerView) =>
  render(
    <AlignerStore start={start} view={view}>
      <Probe />
    </AlignerStore>,
  )

beforeEach(() => window.localStorage.clear())

describe('otherWearerLabel', () => {
  it("uses the other wearer's name, or Them without one", () => {
    expect(otherWearerLabel('Ash')).toBe('Ash')
    expect(otherWearerLabel(null)).toBe('Them')
  })
})

describe('AlignerPersonSwitch', () => {
  it('shows You and the other wearer, with your own tracker picked', async () => {
    renderSwitch('both')
    expect(await screen.findByRole('group', { name: 'Whose tracker' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'You' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Alex' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('switches to theirs, view only, and back to yours', async () => {
    renderSwitch('both')
    fireEvent.click(await screen.findByRole('button', { name: 'Alex' }))
    expect(await screen.findByText('Read only')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'You' }))
    expect(await screen.findByText('View own')).toBeInTheDocument()
    expect(screen.getByText('Can change')).toBeInTheDocument()
  })

  it('goes back to the choice from theirs when you have no treatment', async () => {
    renderSwitch('shared', 'shared')
    fireEvent.click(await screen.findByRole('button', { name: 'You' }))
    expect(await screen.findByText('View choose')).toBeInTheDocument()
  })

  it('hides when nobody else has a treatment', async () => {
    renderSwitch('sample')
    expect(await screen.findByText('View own')).toBeInTheDocument()
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
  })
})

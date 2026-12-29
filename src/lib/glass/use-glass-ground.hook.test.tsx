import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useGlassGround, useHasGlassGround } from './use-glass-ground.hook'

let renders: boolean[] = []
const Scene = () => {
  const isShown = useHasGlassGround()
  renders.push(isShown)
  return <p>{isShown ? 'scene' : 'nothing'}</p>
}
const Screen = () => {
  useGlassGround()
  return null
}

describe('useGlassGround', () => {
  it('shows the scene only while a screen for it is there', () => {
    const { rerender } = render(<Scene />)
    expect(screen.getByText('nothing')).toBeInTheDocument()
    rerender(
      <>
        <Scene />
        <Screen />
      </>,
    )
    expect(screen.getByText('scene')).toBeInTheDocument()
    rerender(<Scene />)
    expect(screen.getByText('nothing')).toBeInTheDocument()
  })

  it('carries on from one screen to the next', () => {
    const page = (key: string) => (
      <>
        <Scene />
        <Screen key={key} />
      </>
    )
    const { rerender } = render(page('hub'))
    renders = []
    rerender(page('fitness'))
    expect(screen.getByText('scene')).toBeInTheDocument()
    expect(renders).not.toContain(false)
  })
})

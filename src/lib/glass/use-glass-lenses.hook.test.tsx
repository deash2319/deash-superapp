import { render } from '@testing-library/react'
import { useRef } from 'react'
import { describe, expect, it } from 'vitest'
import { useGlassLenses } from './use-glass-lenses.hook'

const Page = ({ isOn }: { isOn: boolean }) => {
  const defs = useRef<SVGDefsElement>(null)
  useGlassLenses(defs, isOn)
  return (
    <div data-glass-ground>
      <svg>
        <defs ref={defs} />
      </svg>
      <div className="hub-surface" data-testid="card" />
    </div>
  )
}

describe('useGlassLenses', () => {
  it('leaves cards to the plain blur where the browser cannot bend', () => {
    const { getByTestId, rerender } = render(<Page isOn />)
    expect(getByTestId('card').getAttribute('style')).toBeNull()
    rerender(<Page isOn={false} />)
    expect(getByTestId('card').getAttribute('style')).toBeNull()
  })
})

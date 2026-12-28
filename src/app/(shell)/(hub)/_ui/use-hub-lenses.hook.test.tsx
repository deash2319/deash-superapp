import { render } from '@testing-library/react'
import { useRef } from 'react'
import { describe, expect, it } from 'vitest'
import { useHubLenses } from './use-hub-lenses.hook'

const Page = ({ isOn }: { isOn: boolean }) => {
  const defs = useRef<SVGDefsElement>(null)
  useHubLenses(defs, isOn)
  return (
    <div data-hub>
      <svg>
        <defs ref={defs} />
      </svg>
      <div className="hub-surface" data-testid="card" />
    </div>
  )
}

describe('useHubLenses', () => {
  it('leaves cards to the plain blur where the browser cannot bend', () => {
    const { getByTestId, rerender } = render(<Page isOn />)
    expect(getByTestId('card').getAttribute('style')).toBeNull()
    rerender(<Page isOn={false} />)
    expect(getByTestId('card').getAttribute('style')).toBeNull()
  })
})

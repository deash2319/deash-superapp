import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatTile } from './stat-tile'

describe('StatTile', () => {
  it('names the number for screen readers', () => {
    render(
      <dl>
        <StatTile label="You paid" value="$1,480" />
      </dl>,
    )
    expect(screen.getByRole('term')).toHaveTextContent('You paid')
    expect(screen.getByRole('definition')).toHaveTextContent('$1,480')
  })

  it('takes a bigger number', () => {
    render(
      <dl>
        <StatTile label="Owed" value="$30" valueClassName="text-xl" />
      </dl>,
    )
    expect(screen.getByRole('definition')).toHaveClass('text-xl')
  })
})

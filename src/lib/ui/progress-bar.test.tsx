import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { filledPercent, ProgressBar } from './progress-bar'

describe('filledPercent', () => {
  it('stays between empty and full', () => {
    expect(filledPercent(30, 120)).toBe(25)
    expect(filledPercent(150, 120)).toBe(100)
    expect(filledPercent(-5, 120)).toBe(0)
  })

  it('is empty when there is nothing to fill', () => {
    expect(filledPercent(10, 0)).toBe(0)
  })
})

describe('ProgressBar', () => {
  it('says how far along it is', () => {
    render(<ProgressBar label="Protein" value={61.6} max={140} />)
    const bar = screen.getByRole('progressbar', { name: 'Protein' })
    expect(bar).toHaveAttribute('aria-valuenow', '62')
    expect(bar).toHaveAttribute('aria-valuemax', '140')
    expect(bar.firstElementChild).toHaveStyle({ width: '44%' })
  })
})

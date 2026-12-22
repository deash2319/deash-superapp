import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { DAY_FACES } from '../../domain/aligner.constants'
import { AlignerDayFace } from './aligner-day-face.component'

const svgFor = (face: (typeof DAY_FACES)[number]) =>
  render(<AlignerDayFace face={face} />).container.querySelector('svg')!

it.each(DAY_FACES)('draws the %s face, hidden from screen readers', (face) => {
  const svg = svgFor(face)
  expect(svg).toHaveAttribute('data-face', face)
  expect(svg).toHaveAttribute('aria-hidden')
  expect(svg).toHaveAttribute('viewBox', '0 0 32 32')
})

it('fills a goal day with the tray colour and shows teeth', () => {
  const svg = svgFor('goal')
  expect(svg.querySelector('circle[r="15"]')).toHaveAttribute('fill', 'var(--tray-full)')
  expect(svg.querySelector('path[d="M13.5 17v6.5M18.5 17v6.5"]')).toBeInTheDocument()
})

it('fills a close day with the pale tray colour', () => {
  expect(svgFor('close').querySelector('circle[r="15"]')).toHaveAttribute(
    'fill',
    'var(--tray-pale)',
  )
})

it('greys a short day whatever the tray', () => {
  expect(svgFor('short').querySelector('circle[r="15"]')).toHaveAttribute(
    'fill',
    'var(--aligner-face-short)',
  )
})

it('draws today as a dashed ring in the tray colour, with no face', () => {
  const ring = svgFor('today').querySelector('circle')!
  expect(ring).toHaveAttribute('stroke-dasharray', '4 3')
  expect(ring).toHaveAttribute('stroke', 'var(--tray-full)')
  expect(svgFor('today').querySelectorAll('circle')).toHaveLength(1)
})

it.each(['unlogged', 'partial', 'outside'] as const)('draws %s as an empty circle', (face) => {
  const circles = svgFor(face).querySelectorAll('circle')
  expect(circles).toHaveLength(1)
  expect(circles[0]).toHaveAttribute('fill', 'none')
  expect(circles[0]).toHaveAttribute('stroke', 'var(--border)')
})

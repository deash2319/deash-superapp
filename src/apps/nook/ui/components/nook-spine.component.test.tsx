import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { aBook } from '../../domain/nook-samples'
import { NookSpine } from './nook-spine.component'

const spineOf = (changes = {}) => {
  render(<NookSpine book={aBook(changes)} />)
  return screen.getByText(aBook(changes).title).parentElement as HTMLElement
}

it('is thicker for a longer book, in its cover’s colour', () => {
  const thin = spineOf({ title: 'Thin', pages: 240 })
  const thick = spineOf({
    title: 'Thick',
    pages: 480,
    cover: { path: null, url: null, colour: '#8a1522', ink: '#f7e7bd' },
  })
  expect(Number.parseInt(thick.style.width)).toBeGreaterThan(Number.parseInt(thin.style.width))
  expect(thick.style.getPropertyValue('--nook-cover')).toBe('#8a1522')
})

it('sets long titles smaller, so they fit, and has a slice of the cover at its foot', () => {
  const short = spineOf({ title: 'Ice' })
  const long = spineOf({
    title: 'The Very Long Way to the Sea',
    coverSrc: 'data:image/png;base64,A',
  })
  expect(Number.parseFloat(long.style.fontSize)).toBeLessThan(
    Number.parseFloat(short.style.fontSize),
  )
  expect(long.querySelector('img')).toBeInTheDocument()
  expect(short.querySelector('img')).not.toBeInTheDocument()
})

import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useSize } from './use-size.hook'

const Box = () => {
  const { ref, size } = useSize<HTMLDivElement>({ width: 300, height: 100 })
  return <div ref={ref}>{size ? `${size.width} by ${size.height}` : 'unknown'}</div>
}

it('uses the fallback where nothing is laid out', () => {
  render(<Box />)
  expect(screen.getByText('300 by 100')).toBeInTheDocument()
})

it('uses the element’s own size', () => {
  const measure = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue({ width: 640, height: 200 } as DOMRect)
  render(<Box />)
  expect(screen.getByText('640 by 200')).toBeInTheDocument()
  measure.mockRestore()
})

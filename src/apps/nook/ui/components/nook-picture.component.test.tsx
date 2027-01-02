import { fireEvent, render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { NookPicture } from './nook-picture.component'

it('takes itself away when the picture will not load', () => {
  const { container } = render(<NookPicture src="https://books.google.com/a" />)
  const image = container.querySelector('img')
  expect(image).toHaveAttribute('alt', '')
  if (image) fireEvent.error(image)
  expect(container).toBeEmptyDOMElement()
})

it('is nothing without an address', () => {
  expect(render(<NookPicture src={null} />).container).toBeEmptyDOMElement()
})

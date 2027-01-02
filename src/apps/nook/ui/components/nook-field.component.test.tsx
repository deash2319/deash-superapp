import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { NookField, NookText, wholeNumber } from './nook-field.component'

it('ties each field to its words', () => {
  render(
    <>
      <NookField label="Page" defaultValue="12" />
      <NookText label="The line" defaultValue="Hello" />
    </>,
  )
  expect(screen.getByLabelText('Page')).toHaveValue('12')
  expect(screen.getByLabelText('The line')).toHaveValue('Hello')
})

it('reads only whole numbers', () => {
  expect(['12', ' 7 ', '', '1.5', '-2', 'x'].map(wholeNumber)).toEqual([
    12,
    7,
    null,
    null,
    null,
    null,
  ])
})

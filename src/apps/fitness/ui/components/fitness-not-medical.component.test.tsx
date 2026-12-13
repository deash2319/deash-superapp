import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { NotMedicalAdvice } from './fitness-not-medical.component'

it('says plainly that it is not medical advice', () => {
  render(<NotMedicalAdvice />)
  expect(screen.getByText(/not medical advice/)).toBeInTheDocument()
})

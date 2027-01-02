import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { NookHero, NookPage } from './nook-page.component'

it('frames a screen, with a top in the book’s colour', () => {
  render(
    <>
      <NookHero>Top</NookHero>
      <NookPage className="gap-5">Body</NookPage>
    </>,
  )
  expect(screen.getByText('Top')).toHaveClass('bg-(--nook-cover)')
  expect(screen.getByRole('main')).toHaveClass('px-6', 'gap-5')
})

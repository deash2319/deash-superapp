import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ClosedBadge, KindBadge } from './feedback-badges'

it('labels an idea and a bug in words, each in its own colour', () => {
  render(
    <>
      <KindBadge kind="idea" />
      <KindBadge kind="bug" />
    </>,
  )
  expect(screen.getByText('Idea')).toHaveClass('text-primary')
  expect(screen.getByText('Bug')).toHaveClass('text-destructive')
})

it('says how a note was closed', () => {
  render(
    <>
      <ClosedBadge status="done" />
      <ClosedBadge status="wont_do" />
    </>,
  )
  expect(screen.getByText('Done')).toBeInTheDocument()
  expect(screen.getByText("Won't do")).toBeInTheDocument()
})

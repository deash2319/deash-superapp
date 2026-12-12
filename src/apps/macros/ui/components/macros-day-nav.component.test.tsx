import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MacrosDayNav } from './macros-day-nav.component'

const renderNav = (canGoBack: boolean, canGoForward: boolean) => {
  const onPrevious = vi.fn()
  const onNext = vi.fn()
  render(
    <MacrosDayNav
      title="Today"
      previousLabel="Previous day"
      nextLabel="Next day"
      onPrevious={onPrevious}
      onNext={onNext}
      canGoBack={canGoBack}
      canGoForward={canGoForward}
    />,
  )
  return { onPrevious, onNext }
}

it('moves either way with its arrows', () => {
  const { onPrevious, onNext } = renderNav(true, true)
  expect(screen.getByText('Today')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }))
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }))
  expect(onPrevious).toHaveBeenCalledOnce()
  expect(onNext).toHaveBeenCalledOnce()
})

it('turns off an arrow with nowhere to go', () => {
  renderNav(false, false)
  expect(screen.getByRole('button', { name: 'Previous day' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled()
})

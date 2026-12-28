import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HubWidgetBoundary } from './hub-widget-boundary'

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))

const state = { isBroken: true }
const Flaky = () => {
  if (state.isBroken) throw new Error('no answer')
  return <p>640 left</p>
}

describe('HubWidgetBoundary', () => {
  beforeEach(() => {
    state.isBroken = true
    router.refresh.mockClear()
    // React reports a caught error on the console; it is expected here.
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('names the widget that failed and leaves the others alone', () => {
    render(
      <>
        <HubWidgetBoundary name="Calories left">
          <Flaky />
        </HubWidgetBoundary>
        <HubWidgetBoundary name="Ask">
          <p>Ask</p>
        </HubWidgetBoundary>
      </>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent("Calories left: couldn't load.")
    expect(screen.getByText('Ask')).toBeInTheDocument()
  })

  it('reads it again when asked', async () => {
    render(
      <HubWidgetBoundary name="Calories left">
        <Flaky />
      </HubWidgetBoundary>,
    )
    state.isBroken = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(router.refresh).toHaveBeenCalledOnce()
    expect(await screen.findByText('640 left')).toBeInTheDocument()
  })
})

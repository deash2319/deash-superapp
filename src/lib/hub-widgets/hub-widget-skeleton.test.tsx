import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HubWidgetSkeleton } from './hub-widget-skeleton'

describe('HubWidgetSkeleton', () => {
  it('says which widget is loading', () => {
    render(<HubWidgetSkeleton name="Calories left" />)
    expect(screen.getByRole('status', { name: 'Loading Calories left' })).toBeInTheDocument()
  })
})

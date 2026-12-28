import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { hubApps } from '@/apps/widget-sources'
import { matchPlacements } from '@/lib/hub-widgets/hub-widget.entity'
import { startingLayout } from '../_ui/hub-starting-layout'
import { hubAppsHeadingWidget } from './hub-apps-heading.widget'
import { hubAskWidget } from './hub-ask.widget'
import { countdownSampleWidget, nextEventSampleWidget } from './hub-samples.widget'
import { hubWidgets } from './hub-widgets'

describe('hubWidgets', () => {
  it('lists each widget once', () => {
    const ids = hubWidgets.map((widget) => widget.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has everything the starting layout asks for, in the sizes it asks for', () => {
    const layout = startingLayout(hubApps)
    const matched = matchPlacements(layout, hubWidgets)
    expect(matched.map(({ placement }) => placement)).toEqual(layout)
  })
})

describe('the hub’s own widgets', () => {
  it('opens Ask', () => {
    render(<hubAskWidget.Body />)
    expect(screen.getByRole('link', { name: /Ask about our data/ })).toHaveAttribute('href', '/ask')
  })

  it('heads the app tiles', () => {
    render(<hubAppsHeadingWidget.Body />)
    expect(screen.getByRole('heading', { name: 'Our mini apps' })).toBeInTheDocument()
  })

  it('marks the made-up events as samples', () => {
    render(
      <>
        <nextEventSampleWidget.Body />
        <countdownSampleWidget.Body />
      </>,
    )
    expect(screen.getAllByText('Sample data')).toHaveLength(2)
  })
})

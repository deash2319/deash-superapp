import { render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { useIsInBrowser } from './use-is-in-browser.hook'

const Probe = () => <p>{useIsInBrowser() ? 'browser' : 'server'}</p>

describe('useIsInBrowser', () => {
  it('is false on the server', () => {
    expect(renderToString(<Probe />)).toContain('server')
  })

  it('is true in the browser', () => {
    render(<Probe />)
    expect(screen.getByText('browser')).toBeInTheDocument()
  })
})

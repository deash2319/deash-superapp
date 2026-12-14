import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockAlignerContainer } from '../../server/aligner.container'
import { AlignerShell } from './aligner-shell.component'

const route = vi.hoisted(() => ({ pathname: '/aligner/photos' }))
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }))

// The shell reads saved data through the server actions; here they answer with the sample.
const actions = vi.hoisted(() => ({ getOverview: vi.fn(), getSharedOverview: vi.fn() }))
vi.mock('../../server/aligner.actions', () => actions)

const answerWith = (start: 'sample' | 'shared' | 'empty') => {
  actions.getOverview.mockImplementation(() =>
    createMockAlignerContainer(start, new Date()).getOverview(),
  )
  actions.getSharedOverview.mockImplementation(() =>
    createMockAlignerContainer(start, new Date()).getSharedOverview(),
  )
}

beforeEach(() => {
  route.pathname = '/aligner/photos'
  window.localStorage.clear()
  answerWith('sample')
})

it('shows the screen inside the app once the saved treatment has loaded', async () => {
  render(
    <AlignerShell>
      <p>Screen content</p>
    </AlignerShell>,
  )
  expect(await screen.findByText('Screen content')).toBeInTheDocument()
  expect(actions.getOverview).toHaveBeenCalled()
})

it('has a tab for each part of the app, marking the one open', async () => {
  render(
    <AlignerShell>
      <p>Screen content</p>
    </AlignerShell>,
  )
  const nav = await screen.findByRole('navigation', { name: 'Aligner Tracker' })
  expect(nav).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Photos' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Today' })).not.toHaveAttribute('aria-current')
  expect(screen.getByRole('link', { name: 'Progress' })).toHaveAttribute(
    'href',
    '/aligner/progress',
  )
})

describe('with no treatment of your own', () => {
  const renderShell = () =>
    render(
      <AlignerShell>
        <p>Screen content</p>
      </AlignerShell>,
    )

  it('shows setup when nobody else has a treatment either', async () => {
    answerWith('empty')
    renderShell()
    expect(await screen.findByRole('heading', { name: 'Set up Aligner Tracker' })).toBeVisible()
  })

  it("offers to start your own or view the other wearer's progress", async () => {
    answerWith('shared')
    renderShell()
    expect(await screen.findByRole('button', { name: /Start your own/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /View Alex's progress/ })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('opens setup from the choice', async () => {
    answerWith('shared')
    renderShell()
    fireEvent.click(await screen.findByRole('button', { name: /Start your own/ }))
    expect(await screen.findByRole('heading', { name: 'Set up Aligner Tracker' })).toBeVisible()
  })

  it('shows their progress with the tabs, marked view only', async () => {
    answerWith('shared')
    renderShell()
    fireEvent.click(await screen.findByRole('button', { name: /View Alex's progress/ }))
    expect(await screen.findByText('Screen content')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent("Viewing Alex's progress")
    expect(screen.getByRole('navigation', { name: 'Aligner Tracker' })).toBeInTheDocument()
  })

  it('keeps Settings closed while viewing', async () => {
    answerWith('shared')
    route.pathname = '/aligner/settings'
    window.localStorage.setItem('aligner:view', 'shared')
    renderShell()
    expect(
      await screen.findByText('Settings are for your own treatment, so they are hidden here.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Screen content')).not.toBeInTheDocument()
  })
})

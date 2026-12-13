import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { appRegistry } from '@/apps/registry'
import { HubHome } from './hub-home.component'

const tiles = () => within(screen.getByRole('region', { name: 'Our mini apps' }))

describe('HubHome', () => {
  it('greets the person by name and shows both of them', () => {
    render(<HubHome name="Deon" partner="Ash" apps={appRegistry} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Hi, Deon' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Deon' })).toHaveTextContent('D')
    expect(screen.getByRole('img', { name: 'Ash' })).toHaveTextContent('A')
  })

  it('still greets when no profile could be read', () => {
    render(<HubHome name={null} partner={null} apps={appRegistry} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Hi' })).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('lists every registered app with its description', () => {
    render(<HubHome name={null} partner={null} apps={appRegistry} />)

    for (const app of appRegistry) {
      const link = tiles().getByRole('link', { name: new RegExp(app.name) })
      expect(link).toHaveAttribute('href', `/${app.slug}`)
      expect(link).toHaveTextContent(app.description)
    }
  })

  it('says so when there are no apps', () => {
    render(<HubHome name={null} partner={null} apps={[]} />)

    expect(tiles().getByRole('heading', { name: 'No apps yet' })).toBeInTheDocument()
  })

  it('marks the made-up events as samples', () => {
    render(<HubHome name={null} partner={null} apps={appRegistry} />)

    expect(screen.getAllByText('Sample data')).toHaveLength(2)
  })

  it('links to the Ask screen', () => {
    render(<HubHome name={null} partner={null} apps={appRegistry} />)

    expect(screen.getByRole('link', { name: /Ask about our data/ })).toHaveAttribute('href', '/ask')
  })
})

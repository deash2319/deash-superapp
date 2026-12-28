import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HubHome } from './hub-home.component'

describe('HubHome', () => {
  it('greets the person by name and shows both of them', () => {
    render(
      <HubHome name="Deon" partner="Ash">
        <p>widgets</p>
      </HubHome>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Hi, Deon' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Deon' })).toHaveTextContent('D')
    expect(screen.getByRole('img', { name: 'Ash' })).toHaveTextContent('A')
    expect(screen.getByText('widgets')).toBeInTheDocument()
  })

  it('still greets when no profile could be read', () => {
    render(
      <HubHome name={null} partner={null}>
        <p>widgets</p>
      </HubHome>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Hi' })).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})

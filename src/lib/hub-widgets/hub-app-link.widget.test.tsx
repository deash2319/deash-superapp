import { render, screen } from '@testing-library/react'
import { SaladIcon } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { createAppLinkWidget } from './hub-app-link.widget'

const app = {
  slug: 'macros',
  name: 'Macros',
  shortName: 'Food',
  description: 'Count your calories',
  icon: SaladIcon,
}

describe('createAppLinkWidget', () => {
  it('opens the app, in the app’s own colour', () => {
    const { Body } = createAppLinkWidget(app)
    render(<Body />)
    const link = screen.getByRole('link', { name: /Macros/ })
    expect(link).toHaveAttribute('href', '/macros')
    expect(link).toHaveAttribute('data-app', 'macros')
    expect(link).toHaveTextContent('Count your calories')
  })

  it('is named after the app and comes as a tile or an icon', () => {
    expect(createAppLinkWidget(app)).toMatchObject({
      id: 'macros.link',
      name: 'Macros',
      group: 'apps',
      sizes: ['small', 'mini'],
    })
  })
})

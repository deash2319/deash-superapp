import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { lookStyle, NookLook, useNookLook } from './nook-look.component'

const Probe = () => <p>{useNookLook().colour ?? 'plain'}</p>

it('turns a cover’s colours into tokens, readable in light and dark', () => {
  expect(lookStyle({ colour: '#0f5a5e', ink: '#f7efdb' })).toMatchObject({
    '--nook-cover': '#0f5a5e',
    '--nook-cover-ink': '#f7efdb',
    '--primary': expect.stringMatching(/^light-dark\(#0f5a5e, #[0-9a-f]{6}\)$/),
  })
})

it('hands the book’s colours on to sheets', () => {
  render(
    <NookLook cover={{ colour: '#8a1522', ink: '#f7e7bd' }}>
      <Probe />
      <NookLook cover={null}>
        <Probe />
      </NookLook>
    </NookLook>,
  )
  expect(screen.getByText('#8a1522')).toBeInTheDocument()
  expect(screen.getByText('plain')).toBeInTheDocument()
})

import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerStore } from '../components/aligner-store.component'
import { AlignerSettingsScreen } from './aligner-settings.screen'

it('offers feedback about each Aligner screen from Settings', async () => {
  render(
    <AlignerStore start="sample">
      <AlignerSettingsScreen />
    </AlignerStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
  const about = screen.getByRole('combobox', { name: 'About' })
  expect([...about.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
    'Whole app',
    'Today',
    'Photos',
    'Progress',
  ])
})

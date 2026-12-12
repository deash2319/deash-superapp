import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { getFeedbackStore } from '@/lib/feedback/use-feedback.hook'
import { HubFeedback } from './hub-feedback.component'

const apps = [
  { slug: 'shell', name: 'Our Hub' },
  { slug: 'aligner', name: 'Aligner Tracker' },
  { slug: 'calendar', name: 'Calendar' },
]

const notes = () => within(screen.getByRole('list', { name: 'Notes' })).getAllByRole('listitem')

beforeEach(async () => {
  await getFeedbackStore().restart('sample')
})

describe('HubFeedback', () => {
  it('lists open notes with the app and screen they are about', async () => {
    render(<HubFeedback apps={apps} />)
    expect(await screen.findByRole('radio', { name: 'Open (2)' })).toBeChecked()
    expect(notes()).toHaveLength(2)
    expect(screen.getByText('Aligner Tracker · Photos')).toBeInTheDocument()
    expect(screen.getByText('Calendar · Week')).toBeInTheDocument()
  })

  it('narrows the list to bugs, or to one app', async () => {
    render(<HubFeedback apps={apps} />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Bugs' }))
    expect(notes()).toHaveLength(1)

    fireEvent.click(screen.getByRole('radio', { name: 'All' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by app' }), {
      target: { value: 'calendar' },
    })
    expect(notes()).toHaveLength(1)
    expect(screen.getByText('Calendar · Week')).toBeInTheDocument()
  })

  it('moves a note to Done once it has been worked on', async () => {
    render(<HubFeedback apps={apps} />)
    const [first] = await screen.findAllByRole('button', { name: 'Mark done' })
    fireEvent.click(first!)
    expect(await screen.findByRole('radio', { name: 'Open (1)' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Done (2)' }))
    expect(notes()).toHaveLength(2)
  })

  it('takes a note written on the hub', async () => {
    await getFeedbackStore().restart('empty')
    render(<HubFeedback apps={apps} />)
    expect(await screen.findByText('Nothing open')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'App' }), {
      target: { value: 'calendar' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Show public holidays' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))

    await waitFor(() => expect(notes()).toHaveLength(1))
    expect(screen.getByText('Calendar · Whole app')).toBeInTheDocument()
  })
})

import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AppTheme } from './app-theme'
import { Button } from './button'
import { ListRow } from './list-row'
import { Sheet } from './sheet'
import { ErrorState } from './states'
import { toast, Toaster } from './toast'

describe('design system', () => {
  it('opens a sheet and closes it again', async () => {
    const user = userEvent.setup()
    render(
      <Sheet trigger={<Button>Add</Button>} title="Add item">
        Body
      </Sheet>,
    )

    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('dialog', { name: 'Add item' })).toHaveTextContent('Body')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps a sheet inside the app theme', async () => {
    render(
      <AppTheme slug="aligner">
        <Sheet trigger={<Button>Add</Button>} title="Add item">
          Body
        </Sheet>
      </AppTheme>,
    )

    await userEvent.setup().click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('dialog').closest('[data-app]')).toHaveAttribute('data-app', 'aligner')
  })

  it('makes a whole list row the link when used as a child', () => {
    render(
      <ListRow asChild title="Macros" subtitle="Calories">
        <a href="/macros" />
      </ListRow>,
    )
    expect(screen.getByRole('link', { name: /Macros/ })).toHaveAttribute('href', '/macros')
  })

  it('announces an error and offers a retry', async () => {
    const onRetry = vi.fn()
    render(<ErrorState message="Could not load." onRetry={onRetry} />)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load.')
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('lets a toast button be pressed over an open sheet, which stays open', async () => {
    const user = userEvent.setup()
    const onUndo = vi.fn()
    render(
      <>
        <Sheet trigger={<Button>Add</Button>} title="Add item">
          Body
        </Sheet>
        <Toaster />
      </>,
    )
    await user.click(screen.getByRole('button', { name: 'Add' }))
    act(() => {
      toast('Changed', { action: { label: 'Undo', onClick: onUndo } })
    })
    await user.click(await screen.findByRole('button', { name: 'Undo', hidden: true }))
    expect(onUndo).toHaveBeenCalledOnce()
    expect(screen.getByRole('dialog', { name: 'Add item' })).toBeInTheDocument()
  })

  it('shows a toast', async () => {
    render(<Toaster />)
    act(() => {
      toast('Saved')
    })
    expect(await screen.findByText('Saved')).toBeInTheDocument()
  })
})

'use client'

import { useRouter } from 'next/navigation'
import { Component, startTransition, type ReactNode } from 'react'
import { Button } from '@/lib/ui/button'

type CatcherProps = { fallback: (reset: () => void) => ReactNode; children: ReactNode }

/** React only catches a child's error in a class, so this is the one class the hub has. */
class Catcher extends Component<CatcherProps, { hasFailed: boolean }> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  reset = () => this.setState({ hasFailed: false })

  render() {
    return this.state.hasFailed ? this.props.fallback(this.reset) : this.props.children
  }
}

/** One widget that failed says so in its own place; the rest of the home page carries on. */
export const HubWidgetBoundary = ({ name, children }: { name: string; children: ReactNode }) => {
  const router = useRouter()
  return (
    <Catcher
      fallback={(reset) => (
        <div role="alert" className="hub-surface flex h-full flex-col items-start gap-3 p-5">
          <p className="text-sm">
            <span className="font-bold">{name}</span>: couldn&apos;t load.
          </p>
          <Button
            variant="secondary"
            onClick={() =>
              // Together, so the widget is only drawn again once the server has answered.
              startTransition(() => {
                router.refresh()
                reset()
              })
            }
          >
            Try again
          </Button>
        </div>
      )}
    >
      {children}
    </Catcher>
  )
}

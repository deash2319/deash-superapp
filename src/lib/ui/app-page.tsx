import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { AllAppsLink } from './all-apps-link'

type AppPageProps = ComponentProps<'div'> & {
  /** In Glass, one sheet of glass behind the whole column, for screens of loose rows and text. */
  isPanel?: boolean
}

/**
 * The column an app's screens sit in: phone width, clear of the notch, the sun and moon pill and
 * the bottom bar, with the way back to Our Hub. An app with other bars around it changes the
 * padding with `className`.
 */
export const AppPage = ({ isPanel = false, className, children, ...props }: AppPageProps) => (
  <div
    data-app-page
    data-glass-panel={isPanel ? 'page' : undefined}
    className={cn(
      'mx-auto flex w-full max-w-lg flex-1 flex-col px-6 pt-[calc(1.5rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] pb-[calc(6rem+env(safe-area-inset-bottom))]',
      className,
    )}
    {...props}
  >
    {children}
    <AllAppsLink />
  </div>
)

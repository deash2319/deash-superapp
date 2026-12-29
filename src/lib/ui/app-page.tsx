import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { AllAppsLink } from './all-apps-link'

/**
 * The column an app's screens sit in: phone width, clear of the notch, the sun and moon pill and
 * the bottom bar, with the way back to Our Hub. An app with other bars around it changes the
 * padding with `className`.
 */
export const AppPage = ({ className, children, ...props }: ComponentProps<'div'>) => (
  <div
    data-app-page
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

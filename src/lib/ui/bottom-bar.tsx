import type { ComponentPropsWithoutRef, ElementType } from 'react'
import { cn } from '@/lib/utils'

type BottomBarProps<Tag extends ElementType> = { as?: Tag } & Omit<
  ComponentPropsWithoutRef<Tag>,
  'as'
>

/**
 * A bar fixed to the bottom of the window, centred beside the sidebar (`--sidebar-room`) and clear
 * of the phone's home line. Keep its background solid: the page scrolls behind it.
 * `data-bottom-bar` lets a style float it on a laptop (ADR-0026).
 */
export const BottomBar = <Tag extends ElementType = 'div'>({
  as,
  className,
  ...props
}: BottomBarProps<Tag> & { className?: string }) => {
  const Component: ElementType = as ?? 'div'
  return (
    <Component
      data-bottom-bar
      className={cn(
        'fixed right-0 bottom-0 left-(--sidebar-room,0px) z-10 mx-auto w-full max-w-lg border-t bg-background pb-[env(safe-area-inset-bottom)]',
        className,
      )}
      {...props}
    />
  )
}

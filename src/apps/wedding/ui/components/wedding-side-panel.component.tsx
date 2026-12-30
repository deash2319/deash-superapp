import type { ComponentProps } from 'react'
import { SidePanel } from '@/lib/ui/side-panel'

/** The panel beside a desktop list (`SidePanel`), in the planner's own type and colours. */
export const WeddingSidePanel = (
  props: Omit<
    ComponentProps<typeof SidePanel>,
    'titleClassName' | 'questionClassName' | 'closesOnEscape'
  >,
) => (
  <SidePanel
    {...props}
    titleClassName="wedding-display text-[27px] leading-tight font-semibold"
    questionClassName="border-(--wedding-due)"
  />
)

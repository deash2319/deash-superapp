import { useIsDesktop } from '@/lib/ui/use-is-desktop.hook'
import { useCalendarStore } from './use-calendar-store.hook'

/**
 * Whether to draw the laptop views: the window is wide enough and this person hasn't asked for the
 * phone's own there. It never depends on Classic or Glass (ADR-0021).
 */
export const useCalendarIsWide = () => {
  const { data } = useCalendarStore()
  const isDesktop = useIsDesktop()
  return isDesktop && data.viewSettings.laptopLayout === 'wide'
}

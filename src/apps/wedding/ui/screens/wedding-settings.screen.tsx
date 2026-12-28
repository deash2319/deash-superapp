'use client'

import { WeddingSettingsDesktop } from '../components/wedding-settings-desktop.component'
import { WeddingSettingsPhone } from '../components/wedding-settings-phone.component'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'

export { toSettings } from '../components/wedding-settings-phone.component'

/**
 * The date, budget and table size, the shared Feedback section, and the sample-data switch, laid
 * out for a phone or a laptop (ADR-0021).
 */
export const WeddingSettingsScreen = () =>
  useWeddingIsDesktop() ? <WeddingSettingsDesktop /> : <WeddingSettingsPhone />

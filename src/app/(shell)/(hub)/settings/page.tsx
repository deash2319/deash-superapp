import { Suspense } from 'react'
import { getHubProfile } from '@/lib/auth/hub-profile'
import { HubSettings } from '../_ui/hub-settings.component'

const NamedSettings = async () => <HubSettings name={(await getHubProfile()).name} />

/** The screen is sent straight away; the name follows once the profile has been read. */
const SettingsPage = () => (
  <Suspense fallback={<HubSettings name={null} />}>
    <NamedSettings />
  </Suspense>
)

export default SettingsPage

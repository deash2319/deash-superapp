import { saveHubLook } from '@/lib/hub-prefs/hub-prefs.actions'
import { HubSettings } from '../_ui/hub-settings.component'

const SettingsPage = () => (
  <div className="flex flex-col gap-4 px-5 pt-[calc(2rem+var(--theme-pill-room,0px))] pb-6 lg:max-w-5xl lg:px-14 lg:pt-[calc(3rem+var(--theme-pill-room,0px))]">
    <h1 className="hub-serif text-3xl font-semibold">Settings</h1>
    <HubSettings save={saveHubLook} />
  </div>
)

export default SettingsPage

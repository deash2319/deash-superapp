import { ThemeEntry } from '@/lib/theme/theme-entry'
import { EmptyState } from '@/lib/ui/states'

const SettingsPage = () => (
  <div className="flex flex-col gap-4 px-5 pt-[calc(2rem+var(--theme-pill-room,0px))] lg:max-w-3xl lg:px-14 lg:pt-[calc(3rem+var(--theme-pill-room,0px))]">
    <h1 className="hub-serif text-3xl font-semibold">Settings</h1>
    <ThemeEntry />
    <EmptyState title="Coming soon" message="Account and connection settings will live here." />
  </div>
)

export default SettingsPage

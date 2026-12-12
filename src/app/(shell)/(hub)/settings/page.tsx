import { EmptyState } from '@/lib/ui/states'

const SettingsPage = () => (
  <div className="flex flex-col px-5 pt-8 lg:px-14 lg:pt-12">
    <h1 className="hub-serif text-3xl font-semibold">Settings</h1>
    <EmptyState title="Coming soon" message="Account and connection settings will live here." />
  </div>
)

export default SettingsPage

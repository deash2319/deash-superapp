import { Suspense } from 'react'
import { appRegistry } from '@/apps/registry'
import { getHubGreeting } from '@/lib/hub-context/hub-context.queries'
import { HubHome } from './_ui/hub-home.component'

const apps = appRegistry.filter((app) => app.status !== 'archived')

const GreetedHome = async () => <HubHome {...await getHubGreeting()} apps={apps} />

/** The tiles are sent straight away; the names follow once the profile has been read. */
const HubPage = () => (
  <Suspense fallback={<HubHome name={null} partner={null} apps={apps} />}>
    <GreetedHome />
  </Suspense>
)

export default HubPage

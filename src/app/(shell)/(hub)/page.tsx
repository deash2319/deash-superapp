import { Suspense } from 'react'
import { hubApps } from '@/apps/widget-sources'
import { getHubGreeting } from '@/lib/hub-context/hub-context.queries'
import { HubGrid } from './_ui/hub-grid.component'
import { HubHome } from './_ui/hub-home.component'
import { startingLayout } from './_ui/hub-starting-layout'
import { hubWidgets } from './_widgets/hub-widgets'

const widgets = <HubGrid placements={startingLayout(hubApps)} widgets={hubWidgets} />

const GreetedHome = async () => <HubHome {...await getHubGreeting()}>{widgets}</HubHome>

/** The tiles are sent straight away; the names follow once the profile has been read. */
const HubPage = () => (
  <Suspense
    fallback={
      <HubHome name={null} partner={null}>
        {widgets}
      </HubHome>
    }
  >
    <GreetedHome />
  </Suspense>
)

export default HubPage

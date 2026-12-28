import { Suspense } from 'react'
import { hubApps } from '@/apps/widget-sources'
import { getHubGreeting } from '@/lib/hub-context/hub-context.queries'
import { saveHubWidgets } from '@/lib/hub-prefs/hub-prefs.actions'
import { getHubPrefs } from '@/lib/hub-prefs/hub-prefs.queries'
import { getHubScreen } from '@/lib/hub-prefs/hub-screen'
import { matchPlacements } from '@/lib/hub-widgets/hub-widget.entity'
import { drawWidgets } from './_ui/hub-drawn-widgets'
import { HubEditableHome } from './_ui/hub-editable-home.component'
import { HubGrid, HubGridWait } from './_ui/hub-grid.component'
import { HubHome } from './_ui/hub-home.component'
import type { WidgetInfo } from './_ui/hub-layout'
import { HubScreenSync } from './_ui/hub-screen-sync.component'
import { startingLayout } from './_ui/hub-starting-layout'
import { hubWidgets } from './_widgets/hub-widgets'

const starting = startingLayout(hubApps)

/** The parts of each widget the browser needs; how it is drawn stays on the server. */
const widgetInfo: WidgetInfo[] = hubWidgets.map(({ id, name, description, group, sizes }) => ({
  id,
  name,
  description,
  group,
  sizes,
}))

const OwnHome = async () => {
  const [greeting, prefs, screen] = await Promise.all([
    getHubGreeting(),
    getHubPrefs(),
    getHubScreen(),
  ])
  const own = prefs?.widgets[screen] ?? null
  const saved = own && matchPlacements(own, hubWidgets).map(({ placement }) => placement)
  return (
    <>
      <HubScreenSync screen={screen} isCustom={saved !== null} />
      <HubEditableHome
        // Each screen has its own arrangement, so crossing 1024 px starts afresh.
        key={screen}
        {...greeting}
        screen={screen}
        saved={saved}
        starting={starting}
        widgets={widgetInfo}
        drawn={drawWidgets(saved ?? starting, hubWidgets)}
        save={saveHubWidgets}
      />
    </>
  )
}

/** The links are sent straight away; the person's own page follows once it has been read. */
const HubPage = () => (
  <Suspense
    fallback={
      <HubHome name={null} partner={null}>
        <div className="hub-wait-start">
          <HubGrid placements={starting} widgets={hubWidgets} />
        </div>
        <div className="hub-wait-custom">
          <HubGridWait />
        </div>
      </HubHome>
    }
  >
    <OwnHome />
  </Suspense>
)

export default HubPage

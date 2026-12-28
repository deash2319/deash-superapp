import Link from 'next/link'
import type { AppManifest } from '@/lib/app-manifest'
import type { HubWidget } from './hub-widget.types'

type LinkedApp = Pick<AppManifest, 'slug' | 'name' | 'shortName' | 'description' | 'icon'>

/**
 * The app's tile: icon, name and one line. In a mini slot (a narrow container) it is only the
 * icon and the short name, side by side on a laptop and stacked on a phone.
 */
export const HubAppLink = ({ slug, name, shortName, description, icon: Icon }: LinkedApp) => (
  <Link
    href={`/${slug}`}
    data-app={slug}
    className="hub-surface hub-tile group-data-[size=mini]/widget:min-h-0 group-data-[size=mini]/widget:items-center group-data-[size=mini]/widget:justify-center group-data-[size=mini]/widget:gap-1.5 group-data-[size=mini]/widget:px-2 group-data-[size=mini]/widget:py-3 group-data-[size=mini]/widget:text-center flex h-full min-h-[150px] flex-col justify-between p-4 outline-none focus-visible:ring-3 focus-visible:ring-(--hub-accent) lg:min-h-(--hub-tile-height,230px) lg:p-6"
  >
    <span className="hub-chip group-data-[size=mini]/widget:m-0 -m-1.5 flex size-11 shrink-0 items-center justify-center rounded-2xl">
      <Icon aria-hidden className="size-8" strokeWidth={1.8} />
    </span>
    <span>
      <span className="group-data-[size=mini]/widget:hidden block font-bold lg:text-[22px]">
        {name}
      </span>
      <span className="group-data-[size=mini]/widget:block hidden text-sm leading-tight font-bold">
        {shortName}
      </span>
      <span className="group-data-[size=mini]/widget:hidden mt-0.5 block text-[13px] text-(--hub-muted) lg:text-sm">
        {description}
      </span>
    </span>
  </Link>
)

/** The link every app gets without writing one, from its manifest. */
export const createAppLinkWidget = (app: LinkedApp): HubWidget => ({
  id: `${app.slug}.link`,
  name: app.name,
  description: app.description,
  group: 'apps',
  sizes: ['small', 'mini'],
  isStatic: true,
  Body: () => <HubAppLink {...app} />,
})

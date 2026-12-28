import { appRegistry } from '@/apps/registry'
import { shellManifest } from '@/lib/shell-manifest'
import { webManifest } from '@/lib/web-manifest'

// Not `app/manifest.ts`: that file would override the per-app manifest link on every page.
const installable = [
  { slug: 'shell', path: '/', ...shellManifest },
  ...appRegistry.map((app) => ({ ...app, path: `/${app.slug}` })),
]

export const generateStaticParams = () => installable.map(({ slug }) => ({ slug }))

export const GET = async (_request: Request, { params }: RouteContext<'/manifests/[slug]'>) => {
  const { slug } = await params
  const app = installable.find((entry) => entry.slug === slug)
  if (!app) return new Response('Not found', { status: 404 })
  return Response.json(webManifest(app, app.path, app.slug), {
    headers: { 'Content-Type': 'application/manifest+json' },
  })
}

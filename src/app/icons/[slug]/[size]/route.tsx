import { ImageResponse } from 'next/og'
import { appRegistry } from '@/apps/registry'
import { shellManifest } from '@/lib/shell-manifest'

const SIZES = ['180', '192', '512']
const icons = [{ slug: 'shell', ...shellManifest }, ...appRegistry]

export const generateStaticParams = () =>
  icons.flatMap(({ slug }) => SIZES.map((size) => ({ slug, size })))

/** Placeholder icon: the app's initial on its accent colour, full bleed so it can be masked. */
export const GET = async (_request: Request, { params }: RouteContext<'/icons/[slug]/[size]'>) => {
  const { slug, size } = await params
  const app = icons.find((entry) => entry.slug === slug)
  if (!app || !SIZES.includes(size)) return new Response('Not found', { status: 404 })
  const pixels = Number(size)

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: app.theme.accent,
        color: app.theme.background,
        fontSize: pixels * 0.5,
      }}
    >
      {app.shortName.charAt(0).toUpperCase()}
    </div>,
    { width: pixels, height: pixels },
  )
}

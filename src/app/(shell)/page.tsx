import Link from 'next/link'
import { appRegistry } from '@/apps/registry'
import { EmptyState } from '@/lib/ui/states'

const DirectoryPage = () => {
  const apps = appRegistry.filter((app) => app.status !== 'archived')
  return (
    <main className="flex flex-1 flex-col gap-4 p-4">
      <h1 className="type-title">Deash Superapp</h1>
      {apps.length === 0 ? (
        <EmptyState title="No apps yet" />
      ) : (
        <ul className="grid grid-cols-3 gap-x-2 gap-y-6">
          {apps.map((app) => (
            <li key={app.slug}>
              <Link href={`/${app.slug}`} className="flex flex-col items-center gap-2">
                <span
                  aria-hidden
                  className="flex size-18 items-center justify-center rounded-xl text-2xl font-semibold"
                  style={{ background: app.theme.accent, color: app.theme.background }}
                >
                  {app.shortName.charAt(0)}
                </span>
                <span className="type-caption">{app.shortName}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-auto rounded-lg bg-muted p-3 text-sm">
        Open an app, then Share › Add to Home Screen to give it its own icon.
      </p>
    </main>
  )
}

export default DirectoryPage

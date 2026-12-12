import { ChevronRightIcon } from 'lucide-react'
import Link from 'next/link'
import { signOut } from '@/lib/auth/actions'
import { Button } from '@/lib/ui/button'
import { ListRow } from '@/lib/ui/list-row'

const sectionTitle = 'mt-6 mb-1 px-4 type-caption'

/** Who is signed in, what is connected, and the way out. */
export const HubSettings = ({ name }: { name: string | null }) => (
  <div className="flex w-full max-w-lg flex-col px-1 pt-8 lg:px-10 lg:pt-12">
    <h1 className="hub-serif px-4 text-3xl font-semibold">Settings</h1>

    <h2 className={sectionTitle}>You</h2>
    <ListRow title={name ?? 'Your account'} subtitle="Signed in with email code" />

    <h2 className={sectionTitle}>Home screen</h2>
    <ListRow title="Pinned and hidden apps" subtitle="Coming later" />

    <h2 className={sectionTitle}>Connections</h2>
    <ListRow
      asChild
      title="Integrations"
      subtitle="AI, Telegram, calendar feed"
      trailing={<ChevronRightIcon aria-hidden className="size-5 text-muted-foreground" />}
    >
      <Link href="/settings/integrations" />
    </ListRow>

    <form action={signOut} className="mt-8 px-4">
      <Button type="submit" variant="secondary" size="block">
        Sign out
      </Button>
    </form>
  </div>
)

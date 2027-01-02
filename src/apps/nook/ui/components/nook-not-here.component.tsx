import { EmptyState } from '@/lib/ui/states'
import { NookLink } from './nook-header.component'
import { NookPage } from './nook-page.component'

/** For an address whose book or list was removed, or was never yours to open. */
export const NookNotHere = ({ what }: { what: 'book' | 'list' | 'shelf' }) => (
  <NookPage>
    <EmptyState
      title={`This ${what} is not here`}
      message="It may have been removed."
      action={<NookLink href="/nook">Go to Library</NookLink>}
    />
  </NookPage>
)

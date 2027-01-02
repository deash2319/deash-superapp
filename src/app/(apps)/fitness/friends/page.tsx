import { Suspense } from 'react'
import { FitnessFriendsScreen, loadFriendsStart } from '@/apps/fitness'
import { previewFriendCardAction } from '@/apps/friend-actions'
import { LoadingState } from '@/lib/ui/states'

const Friends = async () => (
  <FitnessFriendsScreen start={await loadFriendsStart()} preview={previewFriendCardAction} />
)

const FitnessFriendsPage = () => (
  <Suspense fallback={<LoadingState />}>
    <Friends />
  </Suspense>
)

export default FitnessFriendsPage

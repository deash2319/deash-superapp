import { Suspense } from 'react'
import { MoneyFriendScreen } from '@/apps/money'

type Params = PageProps<'/money/record/friends/[friendId]'>['params']

const Friend = async ({ params }: { params: Params }) => {
  const { friendId } = await params
  return <MoneyFriendScreen friendId={friendId} />
}

/** The id is only known when the page is opened, so the screen waits for it. */
const MoneyFriendPage = ({ params }: PageProps<'/money/record/friends/[friendId]'>) => (
  <Suspense>
    <Friend params={params} />
  </Suspense>
)

export default MoneyFriendPage

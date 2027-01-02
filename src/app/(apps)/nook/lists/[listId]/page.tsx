import { Suspense } from 'react'
import { NookListScreen } from '@/apps/nook'

type Params = PageProps<'/nook/lists/[listId]'>['params']

const Opened = async ({ params }: { params: Params }) => {
  const { listId } = await params
  return <NookListScreen listId={listId} />
}

/** The address is only known when the page is opened, so the screen waits for it. */
const NookListPage = ({ params }: PageProps<'/nook/lists/[listId]'>) => (
  <Suspense>
    <Opened params={params} />
  </Suspense>
)

export default NookListPage

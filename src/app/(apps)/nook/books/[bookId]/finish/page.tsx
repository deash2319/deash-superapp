import { Suspense } from 'react'
import { NookFinishScreen } from '@/apps/nook'

type Params = PageProps<'/nook/books/[bookId]/finish'>['params']

const Opened = async ({ params }: { params: Params }) => {
  const { bookId } = await params
  return <NookFinishScreen bookId={bookId} />
}

/** The address is only known when the page is opened, so the screen waits for it. */
const NookFinishPage = ({ params }: PageProps<'/nook/books/[bookId]/finish'>) => (
  <Suspense>
    <Opened params={params} />
  </Suspense>
)

export default NookFinishPage

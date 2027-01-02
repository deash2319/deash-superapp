import { Suspense } from 'react'
import { NookChangeCoverScreen } from '@/apps/nook'

type Params = PageProps<'/nook/books/[bookId]/cover'>['params']

const Opened = async ({ params }: { params: Params }) => {
  const { bookId } = await params
  return <NookChangeCoverScreen bookId={bookId} />
}

/** The address is only known when the page is opened, so the screen waits for it. */
const NookChangeCoverPage = ({ params }: PageProps<'/nook/books/[bookId]/cover'>) => (
  <Suspense>
    <Opened params={params} />
  </Suspense>
)

export default NookChangeCoverPage

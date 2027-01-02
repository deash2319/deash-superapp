import { Suspense } from 'react'
import { NookBookScreen } from '@/apps/nook'

type Params = PageProps<'/nook/books/[bookId]'>['params']

const Opened = async ({ params }: { params: Params }) => {
  const { bookId } = await params
  return <NookBookScreen bookId={bookId} />
}

/** The address is only known when the page is opened, so the screen waits for it. */
const NookBookPage = ({ params }: PageProps<'/nook/books/[bookId]'>) => (
  <Suspense>
    <Opened params={params} />
  </Suspense>
)

export default NookBookPage

import { Suspense } from 'react'
import { NookShelfScreen } from '@/apps/nook'

type Params = PageProps<'/nook/theirs/[shelf]'>['params']

const Opened = async ({ params }: { params: Params }) => {
  const { shelf } = await params
  return <NookShelfScreen shelf={shelf} isTheirs />
}

/** The address is only known when the page is opened, so the screen waits for it. */
const NookTheirShelfPage = ({ params }: PageProps<'/nook/theirs/[shelf]'>) => (
  <Suspense>
    <Opened params={params} />
  </Suspense>
)

export default NookTheirShelfPage

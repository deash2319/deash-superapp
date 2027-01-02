import { Suspense } from 'react'
import { MoneySavedScanScreen } from '@/apps/money'

type Params = PageProps<'/money/scan/[scanId]'>['params']

const SavedScan = async ({ params }: { params: Params }) => {
  const { scanId } = await params
  return <MoneySavedScanScreen key={scanId} scanId={scanId} />
}

/** The id is only known when the page is opened, so the screen waits for it. */
const MoneySavedScanPage = ({ params }: PageProps<'/money/scan/[scanId]'>) => (
  <Suspense>
    <SavedScan params={params} />
  </Suspense>
)

export default MoneySavedScanPage

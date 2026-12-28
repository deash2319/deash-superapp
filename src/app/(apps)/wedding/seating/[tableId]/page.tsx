import { Suspense } from 'react'
import { WeddingTableFormScreen } from '@/apps/wedding'

type Params = PageProps<'/wedding/seating/[tableId]'>['params']

const TableForm = async ({ params }: { params: Params }) => {
  const { tableId } = await params
  return <WeddingTableFormScreen tableId={tableId} />
}

/** The id is only known when the page is opened, so the form waits for it. */
const WeddingTablePage = ({ params }: PageProps<'/wedding/seating/[tableId]'>) => (
  <Suspense>
    <TableForm params={params} />
  </Suspense>
)

export default WeddingTablePage

import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { ConsentCard } from '@/lib/connector/consent-card'
import { readConsentRequest } from '@/lib/connector/connector-consent'
import { LoadingState } from '@/lib/ui/states'

type Search = Promise<{ authorization_id?: string | string[] }>

const Consent = async ({ search }: { search: Search }) => {
  const { authorization_id: id } = await search
  const request =
    typeof id === 'string' ? await readConsentRequest(id) : { kind: 'refused' as const }
  if (request.kind === 'settled') redirect(request.redirectTo)
  return <ConsentCard request={request} />
}

/** Where Supabase sends one of us when Claude asks to connect (ADR-0035). */
const ConsentPage = ({ searchParams }: { searchParams: Search }) => (
  <main className="flex flex-1 flex-col items-center justify-center p-6">
    <Suspense fallback={<LoadingState />}>
      <Consent search={searchParams} />
    </Suspense>
  </main>
)

export default ConsentPage

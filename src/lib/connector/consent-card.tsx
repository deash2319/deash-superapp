import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import type { ConsentRequest } from './connector-consent'
import { answerConsentAction } from './connector.actions'

type ConsentCardProps = { request: Exclude<ConsentRequest, { kind: 'settled' }> }

/** Asks one of us whether Claude may use Places, in plain words. */
export const ConsentCard = ({ request }: ConsentCardProps) => {
  if (request.kind === 'refused') {
    return (
      <Card className="max-w-sm">
        <h1 className="hub-serif text-2xl font-semibold">This link no longer works</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Go back to Claude and connect again. If you did not start this, close this page; nothing
          was allowed.
        </p>
      </Card>
    )
  }
  return (
    <Card className="max-w-sm">
      <h1 className="hub-serif text-2xl font-semibold">Let {request.clientName} use Places?</h1>
      <p className="mt-2 text-sm text-muted-foreground">Signed in as {request.email}</p>
      <ul className="mt-4 flex list-disc flex-col gap-1 pl-5 text-sm">
        <li>It can see, add and edit places, and log visits, as you.</li>
        <li>It cannot delete anything.</li>
        <li>It cannot open your other apps, such as Money.</li>
      </ul>
      <form action={answerConsentAction} className="mt-6 flex flex-col gap-2">
        <input type="hidden" name="id" value={request.id} />
        <Button size="block" name="answer" value="allow">
          Allow
        </Button>
        <Button size="block" variant="ghost" name="answer" value="refuse">
          Don’t allow
        </Button>
      </form>
    </Card>
  )
}

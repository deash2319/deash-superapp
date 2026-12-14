import { Suspense } from 'react'
import { assistantSources } from '@/apps/assistant-sources'
import { LoadingState } from '@/lib/ui/states'
import { askHubAssistant } from '../_server/hub-ask.actions'
import { openHubAskSession } from '../_server/hub-ask.queries'
import { HubAskMissing } from '../_ui/hub-ask-missing.component'
import { HubAsk } from '../_ui/hub-ask.component'
import { toHubAskMessages } from '../_ui/hub-ask-thread.component'

type Params = PageProps<'/ask/[sessionId]'>['params']

const appNames = assistantSources.map((source) => source.name)
const suggestions = assistantSources.flatMap((source) => source.suggestions).slice(0, 4)

const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value)

const SavedChat = async ({ params }: { params: Params }) => {
  const { sessionId } = await params
  const opened = isId(sessionId)
    ? await openHubAskSession(sessionId)
    : ({ ok: false, error: 'not-found' } as const)
  if (!opened.ok) return <HubAskMissing />
  return (
    <HubAsk
      key={sessionId}
      appNames={appNames}
      suggestions={suggestions}
      ask={askHubAssistant}
      chat={{ sessionId, messages: toHubAskMessages(opened.value.messages) }}
    />
  )
}

/** A past chat, opened again to read or carry on. Only its owner can open it. */
const AskChatPage = ({ params }: PageProps<'/ask/[sessionId]'>) => (
  <Suspense fallback={<LoadingState label="Opening chat" />}>
    <SavedChat params={params} />
  </Suspense>
)

export default AskChatPage

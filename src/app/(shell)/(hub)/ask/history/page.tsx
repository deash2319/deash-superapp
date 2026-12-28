import { Suspense } from 'react'
import { LoadingState } from '@/lib/ui/states'
import {
  deleteHubAskSession,
  renameHubAskSession,
  restoreHubAskSession,
} from '../_server/hub-ask.actions'
import { listHubAskSessions } from '../_server/hub-ask.queries'
import { HubAskHistory } from '../_ui/hub-ask-history.component'

const PastChats = async () => (
  <HubAskHistory
    sessions={await listHubAskSessions()}
    rename={renameHubAskSession}
    remove={deleteHubAskSession}
    restore={restoreHubAskSession}
  />
)

/** The signed-in person's own past chats with Ask. */
const AskHistoryPage = () => (
  <Suspense fallback={<LoadingState label="Loading past chats" />}>
    <PastChats />
  </Suspense>
)

export default AskHistoryPage

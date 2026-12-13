import { assistantSources } from '@/apps/assistant-sources'
import { askHubAssistant } from './_server/hub-ask.actions'
import { HubAsk } from './_ui/hub-ask.component'

const appNames = assistantSources.map((source) => source.name)
const suggestions = assistantSources.flatMap((source) => source.suggestions).slice(0, 4)

const AskPage = () => <HubAsk appNames={appNames} suggestions={suggestions} ask={askHubAssistant} />

export default AskPage

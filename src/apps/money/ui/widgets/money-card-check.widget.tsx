import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { cardLabel } from '../../domain/money-card.entity'
import { createSupabaseMoneyCardsContainer } from '../../server/money-cards.container'
import { MoneyQuickCardCheck } from '../components/money-quick-card-check.component'

/** Both people's cards, as Money's Cards tab shows them (ADR-0023), named by whose they are. */
const CardCheckBody = async () => {
  const viewer = await getViewer()
  if (!viewer.ok) throw new Error(`money: card check failed: ${viewer.error}`)
  const { userId } = viewer.value
  const [{ cards, rules }, hub] = await Promise.all([
    createSupabaseMoneyCardsContainer(viewer.value).getCards(),
    getHubContext(),
  ])
  const ownerOf = (id: string) =>
    id === userId
      ? 'Your'
      : `${hub?.members.find((member) => member.id === id)?.name || 'Partner'}'s`
  return (
    <MoneyQuickCardCheck
      cards={cards.map((card) => ({
        id: card.id,
        label: `${ownerOf(card.ownerId)} ${cardLabel(card)}`,
      }))}
      rules={rules}
    />
  )
}

export const moneyCardCheckWidget: HubWidget = {
  id: 'money.card-check',
  name: 'Does a card earn here?',
  description: 'Type a shop’s MCC and see which of your cards earn.',
  group: 'utilities',
  sizes: ['medium', 'wide'],
  Body: CardCheckBody,
}

import { emptyTally, pushMessageSchema, type PushMessage, type PushTally } from './push.entity'
import type { PushRecipientRepository, PushSender } from './push.ports'

type NotifyUserDeps = {
  recipients: PushRecipientRepository
  send: PushSender
  now: () => Date
}

/**
 * Sends one message to every phone a person allowed for one app. A phone that has turned
 * notifications off is forgotten (soft delete); a failure on one phone does not stop the rest.
 */
export const notifyUser =
  ({ recipients, send, now }: NotifyUserDeps) =>
  async (ownerId: string, appSlug: string, message: PushMessage): Promise<PushTally> => {
    const checked = pushMessageSchema.parse(message)
    const tally = emptyTally()
    for (const subscription of await recipients.listFor(ownerId, appSlug)) {
      const delivery = await send(subscription, checked)
      tally[delivery] += 1
      if (delivery === 'sent') await recipients.markSent(subscription.id, now())
      if (delivery === 'gone') await recipients.markGone(subscription.id, now())
    }
    return tally
  }

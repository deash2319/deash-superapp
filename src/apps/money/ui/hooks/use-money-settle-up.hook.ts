import { toastWithUndo } from '@/lib/ui/undo-toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { useMoneyStore } from './use-money-store.hook'

type Payment = { id: string; amountCents: number; settledOn: string }

/** Records and undoes what the two of you pay each other back. */
export const useSettleUp = () => {
  const { data, run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const { balanceCents, review } = data

  const undo = async (id: string) =>
    once(() => run((app) => app.undoSettlement(id), 'Payment undone'))

  /** The whole balance settles every open bill; anything else is a part of it. */
  const settle = async (payment: Payment) => {
    const isWhole = payment.amountCents === Math.abs(balanceCents)
    const settles = isWhole ? review.openIds : []
    const result = await once(() =>
      run((app) => app.settleUp({ ...payment, note: null, balanceCents, settles })),
    )
    if (result?.ok) {
      toastWithUndo(isWhole ? 'Marked as settled' : 'Payment saved', () => undo(payment.id))
    }
    return result?.ok ?? false
  }

  return { isBusy, settle, undo }
}

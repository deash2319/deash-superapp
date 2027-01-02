import { useEffect, useMemo, useSyncExternalStore } from 'react'
import {
  BILL_QUEUE_KEY,
  isSameBill,
  queueBill,
  readBillQueue,
  type QueuedBill,
} from '../../domain/money-bill-queue.entity'
import type { SharedExpenseDraft } from '../../domain/money-shared-expense-draft.entity'
import type { MoneyError } from '../../domain/money.constants'
import type { MoneyContainer } from '../../server/money.container'

/** How long to wait before trying again after the database could not be reached. */
export const RETRY_MS = 5_000

/** How often the server may fail on one bill before the others go ahead of it. */
export const MAX_TRIES = 3

/** The browser's error for a request that never got through; anything else came from the server. */
const isNoSignal = (error: unknown) => error instanceof TypeError

const logFailure = (what: string) => (error: unknown) =>
  console.error(`money: ${what} failed`, error instanceof Error ? error.message : error)

type QueueHandlers = {
  app: MoneyContainer
  /** Reads the saved data back once bills were sent; answers whether it could. */
  onSaved: () => Promise<boolean>
  /** A bill that needs the person: the rules refuse it, or the server keeps failing on it. */
  onRefused?: (draft: SharedExpenseDraft, error: MoneyError) => void
}

/**
 * One person's unsent bills. They live in this browser's storage, which other tabs share, so each
 * change reads the newest there first and touches only its own bill. Two tabs may send the same
 * bill; its id makes the second time change nothing.
 */
const createBillQueue = (userId: string | null) => {
  let handlers: QueueHandlers | null = null
  let isStarted = false
  let isSending = false
  let isReading = false
  /** The screen's data is behind the database. */
  let isBehind = false
  let isStorageBroken = false
  let needsSignIn = false
  let sendingId: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let saved: readonly QueuedBill[] = []
  /** New bills thrown away while they were on their way. */
  const dropped = new Set<string>()
  const failures = new Map<string, number>()
  const listeners = new Set<() => void>()

  const read = (): QueuedBill[] | null => {
    if (userId === null) return []
    try {
      return readBillQueue(localStorage.getItem(BILL_QUEUE_KEY(userId)))
    } catch {
      isStorageBroken = true
      return null
    }
  }
  let unsent: readonly QueuedBill[] = read() ?? []

  const write = () => {
    if (userId === null) return
    try {
      if (unsent.length === 0) localStorage.removeItem(BILL_QUEUE_KEY(userId))
      else localStorage.setItem(BILL_QUEUE_KEY(userId), JSON.stringify(unsent))
      isStorageBroken = false
    } catch {
      // Private browsing or full storage: the queue still works for this visit.
      isStorageBroken = true
    }
  }

  const isIn = (queue: readonly QueuedBill[], { draft }: QueuedBill) =>
    queue.some((bill) => bill.draft.id === draft.id)
  const look = () => ({
    queue: [...unsent, ...saved.filter((bill) => !isIn(unsent, bill))],
    needsSignIn,
  })
  let view = look()
  const publish = () => {
    view = look()
    listeners.forEach((listener) => listener())
  }

  const newest = () => (isStorageBroken ? unsent : (read() ?? unsent))
  const change = (edit: (queue: readonly QueuedBill[]) => readonly QueuedBill[]) => {
    unsent = edit(newest())
    write()
    publish()
  }

  const schedule = () => {
    clearTimeout(timer)
    // Only the person can sign in, so that is tried again when they return, not by the clock.
    if (isStarted && !needsSignIn) timer = setTimeout(tryAgain, RETRY_MS)
  }
  const tryAgain = () => {
    if (document.visibilityState === 'hidden') schedule()
    else void sendAll()
  }

  /** Takes the sent bills off the screen's own list once the data holds them. */
  const readBack = async (): Promise<void> => {
    if (!handlers || !isStarted || isReading || (saved.length === 0 && !isBehind)) return
    isReading = true
    isBehind = false
    const before = saved
    const isFresh = await handlers.onSaved().catch(() => false)
    isReading = false
    if (!isFresh) {
      isBehind = true
      return schedule()
    }
    saved = saved.filter((bill) => !before.includes(bill))
    publish()
    return readBack()
  }

  const wait = () =>
    change((queue) =>
      queue.map((bill) => (bill.state === 'saving' ? { ...bill, state: 'waiting' } : bill)),
    )

  const refuse = (sent: QueuedBill, error: MoneyError) => {
    if (dropped.delete(sent.draft.id) || !newest().some((bill) => isSameBill(bill, sent))) return
    change((queue) =>
      queue.map((bill) => (isSameBill(bill, sent) ? { ...bill, state: 'refused' } : bill)),
    )
    handlers?.onRefused?.(sent.draft, error)
  }

  const land = async (app: MoneyContainer, sent: QueuedBill) => {
    const { id } = sent.draft
    if (dropped.delete(id)) {
      isBehind = true
      await app.deleteSharedExpense(id).catch(logFailure('delete a discarded bill'))
      return
    }
    saved = [...saved.filter((bill) => bill.draft.id !== id), { ...sent, state: 'saved' }]
    change((queue) =>
      queue.flatMap((bill) => {
        if (bill.draft.id !== id) return [bill]
        // A newer version, typed meanwhile, goes next: as an edit, since the bill is there now.
        return isSameBill(bill, sent) ? [] : [{ ...bill, draft: { ...bill.draft, isNew: false } }]
      }),
    )
  }

  /** Sends one bill. Answers whether the rest can go on, or has to wait. */
  const send = async (app: MoneyContainer, sender: string, bill: QueuedBill) => {
    const { id } = bill.draft
    sendingId = id
    try {
      const result = await app.saveSharedExpense(bill.draft, sender)
      needsSignIn = !result.ok && result.error === 'signed-out'
      if (needsSignIn) {
        wait()
        return false
      }
      failures.delete(id)
      if (result.ok) await land(app, bill)
      else refuse(bill, result.error)
      return true
    } catch (error) {
      if (isNoSignal(error)) {
        wait()
        return false
      }
      logFailure('save a bill')(error)
      const tries = (failures.get(id) ?? 0) + 1
      failures.set(id, tries)
      // The server may only be down for a moment, so the first failures wait as no signal does.
      if (tries < MAX_TRIES) return false
      refuse(bill, 'save-failed')
      return true
    } finally {
      sendingId = null
    }
  }

  const sendAll = async () => {
    clearTimeout(timer)
    if (isSending || userId === null) return
    isSending = true
    let canGoOn = true
    while (canGoOn && isStarted && handlers) {
      unsent = newest()
      publish()
      const next = unsent.find((bill) => bill.state !== 'refused')
      if (!next) break
      canGoOn = await send(handlers.app, userId, next)
    }
    isSending = false
    if (!canGoOn) schedule()
    await readBack()
  }

  const onReturn = () => {
    if (document.visibilityState === 'visible') void sendAll()
  }
  /** Another tab changed the queue. What it took out was saved or thrown away there. */
  const onStorage = ({ key }: StorageEvent) => {
    if (userId === null || (key !== null && key !== BILL_QUEUE_KEY(userId))) return
    const before = unsent
    unsent = newest()
    const gone = before.filter((bill) => !isIn(unsent, bill) && bill.draft.id !== sendingId)
    saved = [
      ...saved,
      ...gone
        .filter((bill) => !isIn(saved, bill))
        .map((bill) => ({ ...bill, state: 'saved' as const })),
    ]
    publish()
    void readBack()
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    look: () => view,
    connect: (next: QueueHandlers) => {
      handlers = next
    },
    start: () => {
      isStarted = true
      window.addEventListener('online', onReturn)
      window.addEventListener('storage', onStorage)
      document.addEventListener('visibilitychange', onReturn)
      void sendAll()
      return () => {
        isStarted = false
        clearTimeout(timer)
        window.removeEventListener('online', onReturn)
        window.removeEventListener('storage', onStorage)
        document.removeEventListener('visibilitychange', onReturn)
      }
    },
    saveBill: (draft: SharedExpenseDraft) => {
      if (userId === null) return
      // Changed by the person: worth trying afresh.
      failures.delete(draft.id)
      change((queue) => queueBill(queue, draft, new Date()))
      void sendAll()
    },
    retryBill: (id: string) => {
      failures.delete(id)
      change((queue) =>
        queue.map((bill) => (bill.draft.id === id ? { ...bill, state: 'saving' } : bill)),
      )
      void sendAll()
    },
    discardBill: (id: string) => {
      const bill = unsent.find(({ draft }) => draft.id === id)
      if (sendingId === id && bill?.draft.isNew) dropped.add(id)
      saved = saved.filter(({ draft }) => draft.id !== id)
      change((queue) => queue.filter(({ draft }) => draft.id !== id))
    },
  }
}

/**
 * Shared bills typed here, shown at once and sent to the database one by one in the background, so
 * saving never waits for the network. An unsent bill stays on the phone, also when the app is
 * closed: with no signal or nobody signed in it is sent later by itself, and one that is refused
 * stays to be corrected, tried again or thrown away. Nobody else who signs in on the same phone
 * sees or sends it.
 */
export const useBillQueue = (
  app: MoneyContainer,
  { userId, onSaved, onRefused }: { userId: string | null } & Omit<QueueHandlers, 'app'>,
) => {
  const queue = useMemo(() => createBillQueue(userId), [userId])
  const view = useSyncExternalStore(queue.subscribe, queue.look, queue.look)
  useEffect(() => queue.connect({ app, onSaved, onRefused }), [queue, app, onSaved, onRefused])
  useEffect(() => queue.start(), [queue])
  return useMemo(() => {
    const { saveBill, retryBill, discardBill } = queue
    return { ...view, saveBill, retryBill, discardBill }
  }, [queue, view])
}

export type BillQueue = ReturnType<typeof useBillQueue>

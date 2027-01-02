import { centsToInput, toCents } from './money-amount.entity'
import type { BillPayer } from './money-friend.entity'
import {
  scanParts,
  scanShares,
  type Scan,
  type ScanBill,
  type ScanItem,
  type ScanParts,
} from './money-scan.entity'
import { MAX_PERCENT, RECEIPT_DEFAULTS } from './money.constants'

/** An item while it is being typed. */
export type ScanLine = { id: string; name: string; amount: string; had: readonly string[] }

/** A receipt while it is being checked and tagged. */
export type ScanForm = {
  description: string
  spentOn: string
  payer: BillPayer
  present: readonly string[]
  service: string
  gst: string
  lines: readonly ScanLine[]
}

/** A new receipt, with everyone in `present` there and `meId` paying until it is changed. */
export const emptyScanForm = ({
  meId,
  present,
  spentOn,
}: {
  meId: string
  present: readonly string[]
  spentOn: string
}): ScanForm => ({
  description: '',
  spentOn,
  payer: { kind: 'member', id: meId },
  present,
  service: String(RECEIPT_DEFAULTS.servicePercent),
  gst: String(RECEIPT_DEFAULTS.gstPercent),
  lines: [],
})

/** The form a saved receipt opens with. */
export const scanFormOf = (scan: Scan): ScanForm => ({
  description: scan.description,
  spentOn: scan.spentOn,
  payer: scan.payer,
  present: scan.present,
  service: String(scan.servicePercent),
  gst: String(scan.gstPercent),
  lines: scan.items.map(({ id, name, amountCents, had }) => ({
    id,
    name,
    amount: centsToInput(amountCents),
    had,
  })),
})

type ReadReceipt = {
  description: string | null
  lines: readonly { name: string; amountCents: number }[]
  servicePercent: number | null
  gstPercent: number | null
}

/** Fills in what was read from a photo. Everyone starts on every item. */
export const withReceipt = (
  form: ScanForm,
  receipt: ReadReceipt,
  newId: () => string,
): ScanForm => ({
  ...form,
  description: receipt.description ?? form.description,
  service: receipt.servicePercent === null ? form.service : String(receipt.servicePercent),
  gst: receipt.gstPercent === null ? form.gst : String(receipt.gstPercent),
  lines: receipt.lines.map(({ name, amountCents }) => ({
    id: newId(),
    name,
    amount: centsToInput(amountCents),
    had: form.present,
  })),
})

/** Adds an empty line to type an item in. */
export const withNewLine = (form: ScanForm, id: string): ScanForm => ({
  ...form,
  lines: [...form.lines, { id, name: '', amount: '', had: form.present }],
})

/** Adds a line that takes money off. A phone's number keys have no minus, so it is there already. */
export const withDiscount = (form: ScanForm, id: string): ScanForm =>
  withLine(withNewLine(form, id), id, { name: 'Discount', amount: '-' })

export const withLine = (
  form: ScanForm,
  id: string,
  change: Partial<Pick<ScanLine, 'name' | 'amount'>>,
): ScanForm => ({
  ...form,
  lines: form.lines.map((line) => (line.id === id ? { ...line, ...change } : line)),
})

export const withoutLine = (form: ScanForm, id: string): ScanForm => ({
  ...form,
  lines: form.lines.filter((line) => line.id !== id),
})

/** Puts people in who were there too, and on every item until they are tapped off. */
export const withThere = (form: ScanForm, ids: readonly string[]): ScanForm => {
  const added = ids.filter((id) => !form.present.includes(id))
  return {
    ...form,
    present: [...form.present, ...added],
    lines: form.lines.map((line) => ({ ...line, had: [...line.had, ...added] })),
  }
}

/** Takes someone out. An item that only they had goes back to everyone who is left. */
export const withoutThere = (form: ScanForm, id: string): ScanForm => {
  const present = form.present.filter((each) => each !== id)
  return {
    ...form,
    present,
    lines: form.lines.map((line) => {
      const had = line.had.filter((each) => each !== id)
      return { ...line, had: had.length === 0 ? present : had }
    }),
  }
}

/** Taps someone on or off one item. */
export const withHad = (form: ScanForm, lineId: string, id: string): ScanForm => ({
  ...form,
  lines: form.lines.map((line) => {
    if (line.id !== lineId) return line
    const isOn = line.had.includes(id)
    return { ...line, had: isOn ? line.had.filter((each) => each !== id) : [...line.had, id] }
  }),
})

const readPercent = (text: string) => {
  const value = text.trim() === '' ? 0 : Number(text)
  return Number.isFinite(value) && value >= 0 && value <= MAX_PERCENT ? value : null
}

type Wrong = { ok: false; message: string }
/** The items and rates, before who had what matters. */
export type ItemsReading =
  | {
      ok: true
      items: ScanItem[]
      servicePercent: number
      gstPercent: number
      /** What service and GST add. */
      extraCents: number
      totalCents: number
    }
  | Wrong

/** What the lines come to, or the one thing that is wrong with them. Empty lines are left out. */
export const readItems = (form: ScanForm): ItemsReading => {
  const wrong = (message: string): Wrong => ({ ok: false, message })
  const filled = form.lines.filter(({ name, amount }) => name.trim() !== '' || amount.trim() !== '')
  if (filled.length === 0) return wrong('Add at least one item.')
  const items = filled.map(({ id, name, amount, had }, position) => ({
    id,
    name: name.trim(),
    amountCents: toCents(amount) ?? 0,
    had,
    position,
  }))
  if (items.some(({ name, amountCents }) => name === '' || amountCents === 0)) {
    return wrong('Each item needs a name and a price.')
  }
  const [servicePercent, gstPercent] = [readPercent(form.service), readPercent(form.gst)]
  if (servicePercent === null || gstPercent === null) {
    return wrong(`Service and GST go from 0 to ${MAX_PERCENT}%.`)
  }
  const rates = { servicePercent, gstPercent }
  const { totalCents } = scanShares({ ...form, ...rates, items })
  if (totalCents <= 0) return wrong('The items have to come to more than $0.')
  const subtotalCents = items.reduce((total, { amountCents }) => total + amountCents, 0)
  return { ok: true, items, ...rates, extraCents: totalCents - subtotalCents, totalCents }
}

/** Everything to save, with what each person had and what that puts where. */
export type ScanReading =
  | {
      ok: true
      bill: ScanBill
      totalCents: number
      shares: ReadonlyMap<string, number>
      parts: ScanParts
    }
  | Wrong

/** What the form says so far, or the one thing that is missing. */
export const readScan = (form: ScanForm, members: readonly string[]): ScanReading => {
  const wrong = (message: string): Wrong => ({ ok: false, message })
  if (form.description.trim() === '') return wrong('Say where it was.')
  const items = readItems(form)
  if (!items.ok) return items
  if (!form.present.some((id) => id !== form.payer.id)) return wrong('Add who else was there.')
  const forNobody = items.items.find(({ had }) => had.length === 0)
  if (forNobody) return wrong(`Tap who had ${forNobody.name}.`)
  const bill: ScanBill = {
    payer: form.payer,
    present: form.present,
    servicePercent: items.servicePercent,
    gstPercent: items.gstPercent,
    items: items.items,
  }
  const parts = scanParts(bill, members)
  if (!parts.us && parts.debts.length === 0) return wrong('Nobody owes anything for this yet.')
  return { ok: true, bill, ...scanShares(bill), parts }
}

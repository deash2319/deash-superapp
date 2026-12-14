import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import { vendorDraftSchema, type Vendor, type VendorDraft } from '../domain/wedding-vendor.entity'
import type { NewId } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

type VendorDeps = Pick<WeddingRepositories, 'vendors' | 'expenses'> & { newId: NewId }

export type VendorInput = { id: string | null; draft: VendorDraft }

/** Adds a vendor, or changes one. */
export const saveVendor =
  ({ vendors, newId }: Omit<VendorDeps, 'expenses'>) =>
  async ({ id, draft }: VendorInput): Promise<Result<Vendor, WeddingError>> => {
    const parsed = vendorDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const existing = id ? await vendors.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }
    const vendor: Vendor = { ...parsed.data, id: existing?.id ?? newId() }
    await vendors.save(vendor)
    return { ok: true, value: vendor }
  }

/** Removes a vendor. Their payments stay in Expenses, no longer tied to a vendor. */
export const deleteVendor =
  ({ vendors, expenses }: Omit<VendorDeps, 'newId'>) =>
  async (id: string): Promise<Result<void, WeddingError>> => {
    if (!(await vendors.findById(id))) return { ok: false, error: 'not-found' }
    const theirs = (await expenses.list()).filter((expense) => expense.vendorId === id)
    await Promise.all(theirs.map((expense) => expenses.save({ ...expense, vendorId: null })))
    await vendors.softDelete(id)
    return { ok: true, value: undefined }
  }

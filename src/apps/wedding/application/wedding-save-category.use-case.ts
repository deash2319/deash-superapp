import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { CategoryKind, WeddingError } from '../domain/wedding.constants'
import {
  categoryNameSchema,
  sameCategoryName,
  type Category,
} from '../domain/wedding-category.entity'
import type { NewId } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

/**
 * A group to save: `id` null adds it, an id renames that group. `kind` marks it a circle or a role;
 * left out, a new group is a circle and an existing one keeps its kind.
 */
export type CategoryInput = { id: string | null; name: string; kind?: CategoryKind }

/**
 * Adds a group, or renames one and sets whether it is a circle or a role. Adding a name that's already there answers that group, so typing
 * "SAICO" twice never makes two; renaming onto another group's name is turned down.
 */
export const saveCategory =
  ({ categories, newId }: Pick<WeddingRepositories, 'categories'> & { newId: NewId }) =>
  async ({ id, name, kind }: CategoryInput): Promise<Result<Category, WeddingError>> => {
    const parsed = categoryNameSchema.safeParse(name)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const all = await categories.list()
    const same = all.find((category) => sameCategoryName(category.name, parsed.data))
    if (id === null) {
      if (same) return { ok: true, value: same }
      const added: Category = {
        id: newId(),
        name: parsed.data,
        kind: kind ?? 'circle',
        position: all.reduce((last, category) => Math.max(last, category.position + 1), 0),
      }
      await categories.save(added)
      return { ok: true, value: added }
    }
    const existing = all.find((category) => category.id === id)
    if (!existing) return { ok: false, error: 'not-found' }
    if (same && same.id !== id) return { ok: false, error: 'name-taken' }
    const renamed = { ...existing, name: parsed.data, kind: kind ?? existing.kind }
    await categories.save(renamed)
    return { ok: true, value: renamed }
  }

/** Takes a group away; its people stay on the list, in no group if it was their only one. */
export const deleteCategory =
  ({ categories, guestCategories }: Pick<WeddingRepositories, 'categories' | 'guestCategories'>) =>
  async (id: string): Promise<Result<void, WeddingError>> => {
    if (!(await categories.findById(id))) return { ok: false, error: 'not-found' }
    const links = (await guestCategories.list()).filter((link) => link.categoryId === id)
    await Promise.all(links.map((link) => guestCategories.softDelete(link.id)))
    await categories.softDelete(id)
    return { ok: true, value: undefined }
  }

/** People to put in a group (`on`) or take out of it. */
export type TagGuestsInput = { guestIds: string[]; categoryId: string; on: boolean }

/** Puts people in a group or takes them out; people already where they should be are left alone. */
export const tagGuests =
  ({
    guests,
    categories,
    guestCategories,
    newId,
  }: Pick<WeddingRepositories, 'guests' | 'categories' | 'guestCategories'> & { newId: NewId }) =>
  async (input: TagGuestsInput): Promise<Result<number, WeddingError>> => {
    const parsed = z
      .object({
        guestIds: z.array(z.string().min(1)).min(1).max(1000),
        categoryId: z.string().min(1),
        on: z.boolean(),
      })
      .safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { guestIds, categoryId, on } = parsed.data
    if (!(await categories.findById(categoryId))) return { ok: false, error: 'not-found' }
    const live = new Set((await guests.list()).map((guest) => guest.id))
    if (guestIds.some((guestId) => !live.has(guestId))) return { ok: false, error: 'not-found' }
    const inIt = (await guestCategories.list()).filter((link) => link.categoryId === categoryId)
    if (on) {
      const already = new Set(inIt.map((link) => link.guestId))
      const adding = [...new Set(guestIds)].filter((guestId) => !already.has(guestId))
      await Promise.all(
        adding.map((guestId) => guestCategories.save({ id: newId(), guestId, categoryId })),
      )
      return { ok: true, value: adding.length }
    }
    const wanted = new Set(guestIds)
    const removing = inIt.filter((link) => wanted.has(link.guestId))
    await Promise.all(removing.map((link) => guestCategories.softDelete(link.id)))
    return { ok: true, value: removing.length }
  }

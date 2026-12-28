import { z } from 'zod'
import { CATEGORY_NAME_MAX_LENGTH, type CategoryKind } from './wedding.constants'

/**
 * A group people belong to: a circle on our lists (Church friends, SAICO, Work (TJC)) or a role
 * (best man). A person can be in any number of them.
 */
export type Category = {
  id: string
  name: string
  kind: CategoryKind
  /** Order on screen; new ones go last. */
  position: number
}

/** One person in one category. */
export type GuestCategory = {
  id: string
  guestId: string
  categoryId: string
}

export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, 'Give the group a name.')
  .max(CATEGORY_NAME_MAX_LENGTH, `Keep it under ${CATEGORY_NAME_MAX_LENGTH} letters.`)

/** Case and spaces don't matter when telling two names apart, as in the database. */
export const sameCategoryName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('en') === b.trim().toLocaleLowerCase('en')

/** Categories in their order on screen, then by name. */
export const sortCategories = (categories: readonly Category[]) =>
  [...categories].sort(
    (a, b) =>
      a.position - b.position || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  )

/** The ids of the categories a person is in, in the categories' order. */
export const categoryIdsOf = (
  guestId: string,
  links: readonly GuestCategory[],
  categories: readonly Category[],
) => {
  const theirs = new Set(
    links.filter((link) => link.guestId === guestId).map((link) => link.categoryId),
  )
  return sortCategories(categories)
    .filter((category) => theirs.has(category.id))
    .map((category) => category.id)
}

import type { Result } from '@/lib/result'
import type { MoneyCategory } from '../domain/money-category.entity'
import { startingPresets } from '../domain/money-split-preset.entity'
import {
  DEFAULT_MINE_CATEGORIES,
  DEFAULT_US_CATEGORIES,
  type MoneyError,
} from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { SplitPresetRepository } from './money-split-preset.repository'
import type { MoneyPeople, NewId } from './money.ports'

type AddStarterCategoriesDeps = {
  people: MoneyPeople
  categories: CategoryRepository
  presets: SplitPresetRepository
  newId: NewId
}

type Starter = Pick<MoneyCategory, 'name'> & Partial<MoneyCategory>

const starter = (newId: (name: string) => string, category: Starter): MoneyCategory => ({
  id: newId(category.name),
  ownerId: null,
  icon: null,
  parentId: null,
  monthlyBudgetCents: null,
  position: 0,
  split: null,
  ...category,
})

/** The starter Mine categories of one person. */
export const starterMine = (ownerId: string, newId: (name: string) => string) =>
  DEFAULT_MINE_CATEGORIES.map((name, position) => starter(newId, { name, ownerId, position }))

/** The starter Us categories: each big one, followed by the small ones in it. */
export const starterUs = (newId: (name: string) => string) =>
  DEFAULT_US_CATEGORIES.flatMap(({ name, icon, small }, position) => {
    const big = starter(newId, { name, icon, position })
    return [
      big,
      ...small.map(([smallName, smallIcon], place) =>
        starter(newId, { name: smallName, icon: smallIcon, parentId: big.id, position: place }),
      ),
    ]
  })

/**
 * Gives a new person their starter Mine categories, and a new household its Us ones, the first
 * time Money opens. Once either side has ever had a category, deleted ones included, it is left
 * alone, so removing every category never brings the starters back. The split slider's first
 * stops come the same way; `added` counts the categories only.
 */
export const addStarterCategories =
  ({ people, categories, presets, newId }: AddStarterCategoriesDeps) =>
  async (): Promise<Result<{ added: number }, MoneyError>> => {
    const [made, hasStops] = await Promise.all([categories.everMade(), presets.everMade()])
    const toAdd = [
      ...(made.mine ? [] : starterMine(people.me.id, newId)),
      ...(made.us ? [] : starterUs(newId)),
    ]
    for (const category of toAdd) await categories.save(category)
    // All at once: a few of them would count as made, and the rest would never come.
    if (!hasStops) await presets.add(startingPresets(people.me.id, newId))
    return { ok: true, value: { added: toAdd.length } }
  }

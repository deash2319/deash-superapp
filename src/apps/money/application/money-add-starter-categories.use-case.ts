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

const starters = (names: readonly string[], ownerId: string | null, newId: NewId) =>
  names.map((name, position): MoneyCategory => ({
    id: newId(),
    ownerId,
    name,
    monthlyBudgetCents: null,
    position,
    split: null,
  }))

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
      ...(made.mine ? [] : starters(DEFAULT_MINE_CATEGORIES, people.me.id, newId)),
      ...(made.us ? [] : starters(DEFAULT_US_CATEGORIES, null, newId)),
    ]
    for (const category of toAdd) await categories.save(category)
    // All at once: a few of them would count as made, and the rest would never come.
    if (!hasStops) await presets.add(startingPresets(people.me.id, newId))
    return { ok: true, value: { added: toAdd.length } }
  }

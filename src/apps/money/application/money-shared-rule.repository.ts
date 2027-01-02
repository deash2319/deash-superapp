import type { SharedCategoryRule } from '../domain/money-shared-rule.entity'

/**
 * Where the corrections to the sorting of Us are kept, for both of you. Losing one is no reason to
 * lose the bill it came with, so these never throw: what went wrong is only logged.
 */
export type SharedRuleRepository = {
  /** Keeps the rule, in place of any with the same words. */
  save: (rule: SharedCategoryRule) => Promise<void>
  /** Has every rule for one category lead to another. */
  moveCategory: (fromId: string, toId: string) => Promise<void>
}

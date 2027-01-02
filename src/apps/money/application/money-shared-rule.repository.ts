import type { SharedCategoryRule } from '../domain/money-shared-rule.entity'

/** Where the corrections to the sorting of Us are kept, for both of you. */
export type SharedRuleRepository = {
  /** Keeps the rule, in place of any with the same words. */
  save: (rule: SharedCategoryRule) => Promise<void>
}

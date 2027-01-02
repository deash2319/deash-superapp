import type { SharedCategoryRule } from '../domain/money-shared-rule.entity'
import type { SharedRuleRepository } from './money-shared-rule.repository'

/** What the sorting was taught, in memory; `list` is for tests to look. */
export const createMemorySharedRuleRepository = (): SharedRuleRepository & {
  list: () => SharedCategoryRule[]
} => {
  const rules = new Map<string, SharedCategoryRule>()
  return {
    save: async (rule) => void rules.set(rule.match, rule),
    moveCategory: async (fromId, toId) => {
      for (const rule of rules.values()) {
        if (rule.categoryId === fromId) rules.set(rule.match, { ...rule, categoryId: toId })
      }
    },
    list: () => [...rules.values()],
  }
}

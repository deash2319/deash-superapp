import type { MerchantRule } from '../domain/money-merchant-rule.entity'
import type { MerchantRuleRepository } from './money-merchant-rule.repository'

/** Merchant rules in memory, seen as `viewerId` sees them: only their own. */
export const createMemoryMerchantRuleRepository = (
  viewerId: string,
  seed: readonly MerchantRule[] = [],
): MerchantRuleRepository => {
  const rules = new Map(seed.map((rule) => [`${rule.ownerId}|${rule.match}`, rule]))
  return {
    listOwn: async () => [...rules.values()].filter((rule) => rule.ownerId === viewerId),
    save: async (rule) => {
      rules.set(`${rule.ownerId}|${rule.match}`, rule)
    },
  }
}

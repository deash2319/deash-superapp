import type { MerchantRule } from '../domain/money-merchant-rule.entity'

/** Where the signed-in person's merchant rules are kept. Private, like Mine. */
export type MerchantRuleRepository = {
  listOwn: () => Promise<MerchantRule[]>
  /** Adds the rule, replacing any rule with the same words. */
  save: (rule: MerchantRule) => Promise<void>
}

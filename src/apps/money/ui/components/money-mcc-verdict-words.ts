import type { MccVerdict } from '../../domain/money-mcc.entity'

/** A card's verdict in words, the same on the Cards tab and on the hub. */
export const VERDICT_WORDS: Record<MccVerdict['verdict'], string> = {
  earns: 'Earns',
  excluded: "Doesn't earn",
  'not-listed': 'Not on its lists',
}

import { expect, it } from 'vitest'
import { isEmoji } from './money-emoji.entity'

it.each(['💃', '🎓', '🍽️', '👩‍🍳', '⚡', '🇯🇵', '1️⃣'])('%s is one emoji', (text) =>
  expect(isEmoji(text)).toBe(true),
)
it.each(['', 'a', '12', '💃🎓', '💃 ', 'dance'])('“%s” is not', (text) =>
  expect(isEmoji(text)).toBe(false),
)

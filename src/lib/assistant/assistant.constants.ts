/** Caps that keep each question small enough for the free AI tier and quick to answer. */
export const ASSISTANT_LIMITS = {
  questionChars: 500,
  turnChars: 2000,
  /** Earlier turns sent with a question, so follow-ups like "and last week?" make sense. */
  historyTurns: 8,
  readsPerQuestion: 3,
  /** Characters of app data the answer may see; larger reads are cut, never sent whole. */
  dataChars: 12_000,
} as const

export const ASSISTANT_ROLES = ['user', 'assistant'] as const

/** Why the AI could not answer. Each has its own message on the Ask screen. */
export const AI_FAILURES = ['not-configured', 'rate-limited', 'failed'] as const

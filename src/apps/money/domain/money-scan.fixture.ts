import type { Scan } from './money-scan.entity'

/** The design's receipt, for tests: $89.93 between you, Ash, Mei and Jun, and you paid. */
export const testScan = (overrides: Partial<Scan> = {}): Scan => ({
  id: 'scan',
  spentOn: '2026-12-12',
  description: 'Steamboat House',
  payer: { kind: 'member', id: 'me' },
  servicePercent: 10,
  gstPercent: 9,
  present: ['me', 'ash', 'mei', 'jun'],
  items: [
    {
      id: 'i1',
      name: 'Steamboat set',
      amountCents: 4800,
      had: ['me', 'ash', 'mei', 'jun'],
      position: 0,
    },
    { id: 'i2', name: 'Prawn paste', amountCents: 1500, had: ['me', 'mei'], position: 1 },
    { id: 'i3', name: 'Beer', amountCents: 1200, had: ['jun'], position: 2 },
  ],
  createdBy: 'me',
  createdAt: new Date(2026, 11, 12),
  ...overrides,
})

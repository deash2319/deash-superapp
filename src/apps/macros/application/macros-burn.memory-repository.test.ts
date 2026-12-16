import { expect, it } from 'vitest'
import { createMemoryBurnRepository } from './macros-burn.memory-repository'

it("lists one person's burns since a time, newest first", async () => {
  const burns = createMemoryBurnRepository([
    { id: 'a', personId: 'p1', appSlug: 'fitness', burnedAt: new Date('2026-12-10'), kcal: 1 },
    { id: 'b', personId: 'p1', appSlug: 'fitness', burnedAt: new Date('2026-12-15'), kcal: 2 },
    { id: 'c', personId: 'p1', appSlug: 'fitness', burnedAt: new Date('2026-12-14'), kcal: 3 },
    { id: 'd', personId: 'p2', appSlug: 'fitness', burnedAt: new Date('2026-12-15'), kcal: 4 },
  ])
  const found = await burns.listForPerson('p1', new Date('2026-12-12'))
  expect(found.map((burn) => burn.id)).toEqual(['b', 'c'])
  expect(found[0]).toEqual({
    id: 'b',
    appSlug: 'fitness',
    burnedAt: new Date('2026-12-15'),
    kcal: 2,
  })
})

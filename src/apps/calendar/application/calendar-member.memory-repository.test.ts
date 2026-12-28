import { describe, expect, it } from 'vitest'
import { createMemoryMemberRepository } from './calendar-member.memory-repository'

describe('memory member repository', () => {
  it('lists the members it was given', async () => {
    const members = createMemoryMemberRepository([{ id: 'u1', name: 'deon' }])
    expect(await members.listMembers()).toEqual([{ id: 'u1', name: 'deon' }])
  })
})

import { expect, it } from 'vitest'
import { isFriendSecret } from '../domain/fitness-friend-link.entity'
import { hashFriendSecret, newFriendSecret } from './fitness-friend-secret'

it('makes a different secret each time, in the shape friends’ apps expect', () => {
  const secrets = Array.from({ length: 20 }, newFriendSecret)
  expect(secrets.every(isFriendSecret)).toBe(true)
  expect(new Set(secrets).size).toBe(20)
})

it('hashes with SHA-256', async () => {
  expect(await hashFriendSecret('abc')).toBe(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  )
})

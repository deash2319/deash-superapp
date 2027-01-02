import { describe, expect, it } from 'vitest'
import {
  connectedSchema,
  connectSchema,
  isFriendSecret,
  readInvite,
  safeFriendUrl,
} from './fitness-friend-link.entity'

const CODE = 'a'.repeat(43)

describe('safeFriendUrl', () => {
  it.each([
    'http://a.com/x',
    'https://127.0.0.1/x',
    'https://[::1]/x',
    'https://2130706433/x',
    'https://localhost/x',
    'https://db.internal/x',
    'https://a.com:8080/x',
    'https://u:p@a.com/x',
    'https://169.254.169.254/latest',
    'https://a.com/x?next=1',
    'https://printer.local./x',
    'not an address',
    undefined,
  ])('refuses %s', (bad) => {
    expect(safeFriendUrl(bad)).toBeNull()
  })

  it('lets an ordinary address through', () => {
    expect(safeFriendUrl('https://Lifelog.example.app/api/friends')).toBe(
      'https://lifelog.example.app/api/friends',
    )
  })

  it('lets this computer through only when asked to', () => {
    expect(safeFriendUrl('http://localhost:4000/api', true)).toBe('http://localhost:4000/api')
    expect(safeFriendUrl('http://localhost:4000/api')).toBeNull()
  })
})

describe('readInvite', () => {
  it('finds the invite inside a chat message', () => {
    expect(readInvite(`Add me: https://a.com/api/friends#${CODE} see you`)).toEqual({
      address: 'https://a.com/api/friends',
      code: CODE,
    })
  })

  it.each(['hello', 'https://a.com/api/friends', `https://a.com/x#${CODE}b`])(
    'finds none in %s',
    (text) => expect(readInvite(text)).toBeNull(),
  )
})

it('knows a key by its shape', () => {
  expect(isFriendSecret(CODE)).toBe(true)
  expect(isFriendSecret('a'.repeat(42))).toBe(false)
  expect(isFriendSecret(null)).toBe(false)
})

it('reads what friends’ apps send when they connect', () => {
  const sent = { fc: 1, do: 'connect', invite: CODE, key: CODE, url: 'https://a.com', extra: 1 }
  expect(connectSchema.parse(sent)).toEqual({
    fc: 1,
    do: 'connect',
    invite: CODE,
    key: CODE,
    url: 'https://a.com',
  })
  expect(connectSchema.safeParse({ ...sent, key: 'short' }).success).toBe(false)
  expect(connectedSchema.parse({ fc: 1, key: CODE, name: 'Ant' }).name).toBe('Ant')
  expect(connectedSchema.safeParse({ fc: 1 }).success).toBe(false)
})

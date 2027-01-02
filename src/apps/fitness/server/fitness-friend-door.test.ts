// @vitest-environment node
import { createServer, type Server } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { friendApps } from '@/integrations/friends/friend-apps'
import { createMemoryFriends } from '../application/fitness-friend.memory-repository'
import { newFriendSecret } from '../application/fitness-friend-secret'
import { inviteFriend } from '../application/fitness-invite-friend.use-case'
import { joinFriend } from '../application/fitness-join-friend.use-case'
import { readFriends } from '../application/fitness-read-friends.use-case'
import { removeFriend } from '../application/fitness-remove-friend.use-case'
import type { FriendCard } from '../domain/fitness-friend-card.entity'
import { createFriendDoor, INVITE_PAGE } from './fitness-friend-door'

// The brief's own checks: two separate apps with separate tables, over real HTTP. The rest of its
// 28 are next to the rules they test (addresses and odd values in the entities).

const servers: Server[] = []
afterEach(() => {
  servers.splice(0).forEach((server) => {
    server.close()
    server.closeAllConnections()
  })
})

const startApp = async (name: string, card: () => object) => {
  const memory = createMemoryFriends()
  const me = { personId: name, householdId: `${name}-home` }
  const friends = memory.forPerson(me)
  const door = createFriendDoor({
    door: memory.door,
    nameOf: async () => name,
    cardOf: async () => ({ fc: 1, name, ...card() }) as FriendCard,
    newSecret: newFriendSecret,
    allowLocal: true,
  })
  const server = createServer(async (incoming, outgoing) => {
    const chunks: Buffer[] = []
    for await (const chunk of incoming) chunks.push(chunk as Buffer)
    const response = await door(
      new Request(`http://localhost${incoming.url}`, {
        method: incoming.method,
        headers: incoming.headers as Record<string, string>,
        ...(incoming.method === 'POST' && { body: Buffer.concat(chunks) }),
      }),
    )
    outgoing.writeHead(response.status, Object.fromEntries(response.headers))
    outgoing.end(await response.text())
  })
  servers.push(server)
  await new Promise<void>((ready) => server.listen(0, ready))
  const address = server.address()
  const port = typeof address === 'object' ? address?.port : 0
  const url = `http://localhost:${port}/api/friends`
  const deps = {
    friends,
    apps: friendApps,
    url,
    name,
    now: () => new Date(),
    newSecret: newFriendSecret,
    allowLocal: true,
  }
  return {
    url,
    friends,
    memory,
    invite: inviteFriend(deps),
    join: joinFriend(deps),
    read: readFriends(deps),
    remove: removeFriend(deps),
    stop: () => {
      server.close()
      server.closeAllConnections()
    },
  }
}

const connected = async () => {
  const sharing = { isOn: true }
  const ant = await startApp('Ant', () =>
    sharing.isOn
      ? { sessions: [{ type: 'run', km: 4.7 }], levels: { protein: 2, water: 4 } }
      : { away: true },
  )
  const deon = await startApp('Deon', () => ({
    sessions: [{ type: 'gym', title: 'Upper A', minutes: 50, muscles: ['chest', 'back'] }],
    numbers: { kcal: 2050, protein_g: 112 },
    weight_kg: 70,
  }))
  const invite = await ant.invite()
  const joined = await deon.join(`Add me: ${invite} see you`)
  return { ant, deon, sharing, invite, joined }
}

describe('two apps over HTTP', () => {
  it('connects with one paste, and each sees the other', async () => {
    const { ant, deon, joined, invite } = await connected()
    expect(joined).toEqual({ ok: true, value: { name: 'Ant' } })
    const [seenByAnt] = await ant.read()
    const [seenByDeon] = await deon.read()
    expect(seenByAnt).toMatchObject({
      state: 'ok',
      card: { sessions: [{ title: 'Upper A' }], numbers: { protein_g: 112 } },
    })
    expect(seenByDeon).toMatchObject({
      state: 'ok',
      card: { sessions: [{ km: 4.7 }], levels: { water: 4 } },
    })
    expect(JSON.stringify(seenByAnt)).not.toContain('weight')
    expect(JSON.stringify(ant.memory.rows)).not.toContain('Upper')
    expect(await deon.join(invite)).toEqual({ ok: false, error: 'invite-used' })
  })

  it('shows away, then both sides gone after a remove', async () => {
    const { ant, deon, sharing } = await connected()
    sharing.isOn = false
    expect(await deon.read()).toMatchObject([{ state: 'away' }])
    const [link] = await ant.read()
    await ant.remove(link?.id ?? '')
    expect(await ant.read()).toEqual([])
    expect(await deon.read()).toEqual([])
  })

  it('shows a cut link as ended, and an app that is down as offline', async () => {
    const { ant, deon } = await connected()
    const [link] = await ant.friends.listLinks()
    await ant.friends.removeLink(link?.id ?? '')
    expect(await deon.read()).toMatchObject([{ state: 'ended' }])
    ant.stop()
    expect(await deon.read()).toMatchObject([{ state: 'offline' }])
  })
})

describe('the door', () => {
  const open = () => startApp('Ant', () => ({}))

  it('explains an invite opened in a browser, without using it', async () => {
    const ant = await open()
    const invite = await ant.invite()
    const page = await fetch(invite, { headers: { accept: 'text/html,*/*' } })
    expect(page.headers.get('content-type')).toContain('text/plain')
    expect(await page.text()).toBe(INVITE_PAGE)
    expect(ant.memory.rows.invites[0]?.isDeleted).toBe(false)
  })

  it('says 401 in JSON without the right key, and lets nothing be stored on the way', async () => {
    const ant = await open()
    const wrong = { authorization: `Bearer ${'x'.repeat(43)}` }
    for (const headers of [{}, wrong]) {
      const response = await fetch(ant.url, { headers })
      expect(response.status).toBe(401)
      expect(await response.json()).toEqual({ error: 'no such link' })
      expect(response.headers.get('cache-control')).toBe('no-store')
    }
  })

  it('refuses what is too big or not JSON, quietly', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const ant = await open()
    const send = (body: string, type = 'application/json') =>
      fetch(ant.url, { method: 'POST', headers: { 'content-type': type }, body })
    expect((await send(JSON.stringify({ x: 'y'.repeat(40_000) }))).status).toBe(400)
    expect((await send('hello', 'text/plain')).status).toBe(400)
    expect(log).not.toHaveBeenCalled()
  })

  it('tells a friend nothing when our own side fails, and logs it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const door = createFriendDoor({
      ...createMemoryFriends(),
      door: { ...createMemoryFriends().door, findByKeyHash: () => Promise.reject(new Error('db')) },
      nameOf: async () => 'Ant',
      cardOf: async () => ({ fc: 1, name: 'Ant', app: '', away: true }),
      newSecret: newFriendSecret,
    })
    const headers = { authorization: `Bearer ${newFriendSecret()}` }
    const response = await door(new Request('https://ant.example.com/api/friends', { headers }))
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'could not do that' })
    expect(log).toHaveBeenCalledWith('friend card not answered', 'db')
  })
})

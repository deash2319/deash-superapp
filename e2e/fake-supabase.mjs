// A stand-in for Supabase Auth and the profiles table, so the sign-in flow can be tested without a real project.
import { createServer } from 'node:http'
import { handlePostgrest, personOf, seedPostgrest } from './fake-postgrest.mjs'

/**
 * Who signs in with which email. Nearly every test is `one`. `glass` is for tests that switch the
 * look, which changes every screen: run at the same time, they would change it for the others too.
 * `bars` changes the style on the phone, so nobody shares it.
 * `looks` is for the tests that take pictures of an app in every look. The `settle` ones settle every
 * bill there is, so each run has one of its own.
 */
const PEOPLE = {
  'one@test.local': {
    userId: '11111111-1111-1111-1111-111111111111',
    householdId: '33333333-3333-3333-3333-333333333333',
  },
  'glass@test.local': {
    userId: '44444444-4444-4444-4444-444444444444',
    householdId: '55555555-5555-5555-5555-555555555555',
  },
  'looks@test.local': {
    userId: '66666666-6666-6666-6666-666666666666',
    householdId: '77777777-7777-7777-7777-777777777777',
  },
  'bars@test.local': {
    userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    householdId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  },
  'settle-mobile@test.local': {
    userId: '88888888-8888-8888-8888-888888888881',
    householdId: '99999999-9999-9999-9999-999999999991',
  },
  'settle-desktop@test.local': {
    userId: '88888888-8888-8888-8888-888888888882',
    householdId: '99999999-9999-9999-9999-999999999992',
  },
}
Object.values(PEOPLE).forEach(seedPostgrest)

const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

createServer((request, response) => {
  let body = ''
  request.on('data', (chunk) => (body += chunk))
  request.on('end', () => {
    const send = (status, data) => {
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.end(data === null ? '' : JSON.stringify(data))
    }
    const now = Math.floor(Date.now() / 1000)
    const userOf = (id) => ({ id, aud: 'authenticated' })
    const { pathname: path, searchParams } = new URL(request.url, 'http://localhost')

    if (path === '/auth/v1/otp') return send(200, {})
    if (path === '/auth/v1/verify') {
      const { email, token } = JSON.parse(body)
      const person = PEOPLE[email]
      if (token !== '123456' || !person) {
        return send(403, { code: 'otp_expired', msg: 'Token has expired or is invalid' })
      }
      const user = userOf(person.userId)
      const claims = { sub: user.id, role: 'authenticated', exp: now + 3600 }
      return send(200, {
        access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part(claims)}.c2ln`,
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: now + 3600,
        refresh_token: 'refresh',
        user,
      })
    }
    if (path === '/auth/v1/user') return send(200, userOf(personOf(request)))
    if (path === '/rest/v1/profiles') {
      const profiles = [
        {
          id: personOf(request) ?? PEOPLE['one@test.local'].userId,
          display_name: 'Deon',
          colour: '#5B5FEF',
        },
        { id: '22222222-2222-2222-2222-222222222222', display_name: 'Ash', colour: '#ffd3ea' },
      ]
      const only = searchParams.get('id')
      const isAsked = ({ id }) => !only?.startsWith('eq.') || only === `eq.${id}`
      return send(200, profiles.filter(isAsked))
    }
    if (handlePostgrest(request, body, send)) return
    send(404, {})
  })
}).listen(54999)

// A stand-in for Supabase Auth and the profiles table, so the sign-in flow can be tested without a real project.
import { createServer } from 'node:http'
import { handlePostgrest, seedPostgrest } from './fake-postgrest.mjs'

seedPostgrest({
  userId: '11111111-1111-1111-1111-111111111111',
  householdId: '33333333-3333-3333-3333-333333333333',
})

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
    const user = { id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated' }
    const path = new URL(request.url, 'http://localhost').pathname

    if (path === '/auth/v1/otp') return send(200, {})
    if (path === '/auth/v1/verify') {
      if (JSON.parse(body).token !== '123456') {
        return send(403, { code: 'otp_expired', msg: 'Token has expired or is invalid' })
      }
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
    if (path === '/auth/v1/user') return send(200, user)
    if (path === '/rest/v1/profiles') {
      return send(200, [
        { id: user.id, display_name: 'Deon', colour: '#5B5FEF' },
        { id: '22222222-2222-2222-2222-222222222222', display_name: 'Ash', colour: '#ffd3ea' },
      ])
    }
    if (handlePostgrest(request, body, send)) return
    send(404, {})
  })
}).listen(54999)

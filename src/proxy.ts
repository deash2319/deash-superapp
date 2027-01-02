import { NextResponse, type NextRequest } from 'next/server'
import { refreshSession } from '@/lib/supabase/session'

export const proxy = async (request: NextRequest) => {
  const { response, isSignedIn } = await refreshSession(request)
  if (isSignedIn || request.nextUrl.pathname === '/login') return response

  // A rewrite, not a redirect: the address stays inside the installed app's scope, so phones keep
  // showing it as that app while the sign-in form is up.
  const headers = new Headers(response.headers)
  const rewrite = NextResponse.rewrite(new URL('/login', request.url), { request })
  headers.forEach((value, key) => {
    if (key === 'cache-control' || key === 'expires' || key === 'pragma') {
      rewrite.headers.set(key, value)
    }
  })
  response.cookies.getAll().forEach((cookie) => rewrite.cookies.set(cookie))
  return rewrite
}

export const config = {
  // Public: build assets, install files (manifests, icons), the push worker (a browser fetches it
  // without the session), cron routes, which check their own secret, the one route friends'
  // apps read a card from, which checks their key (ADR-0029), Claude's connector, which checks its
  // own token, with the page that says where to sign in for it (ADR-0035), and the wedding guest page, which
  // guests open with their own code instead of signing in (ADR-0018).
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|push-sw.js|manifests/|icons/|hub/|api/cron/|api/friends$|api/mcp$|\\.well-known/oauth-protected-resource(?:/|$)|rsvp(?:/|$)).*)',
  ],
}

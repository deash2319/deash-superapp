import { NextResponse, type NextRequest } from 'next/server'
import { refreshSession } from '@/lib/supabase/session'

export const proxy = async (request: NextRequest) => {
  const { response, isSignedIn } = await refreshSession(request)
  const { pathname, search } = request.nextUrl
  if (isSignedIn || pathname === '/login') return response

  const login = new URL('/login', request.url)
  // Remembered so an installed app icon lands back in its own app after sign-in.
  if (pathname !== '/') login.searchParams.set('next', `${pathname}${search}`)
  const redirect = NextResponse.redirect(login)
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  return redirect
}

export const config = {
  // Public: build assets, install files (manifests, icons) and cron routes, which check their own secret.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifests/|manifest.webmanifest|icons/|api/cron/).*)',
  ],
}

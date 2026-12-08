import { NextResponse } from 'next/server';

/**
 * Send signed-out visitors to /login before a page renders, rather than
 * flashing an empty dashboard and then bouncing.
 *
 * This only checks that a session cookie is PRESENT. Whether it is valid is
 * decided by the API on every request (a stale cookie gets a 401 there, and
 * lib/api.js redirects to /login) — the middleware is a UX nicety, not the lock.
 */

const PUBLIC = ['/login', '/signup', '/guide'];

export function middleware(request) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has('jh_session');

  // The login page itself checks /api/auth/me and moves on if the session is
  // valid. Redirecting here on a merely PRESENT cookie would loop on a stale one.
  if (PUBLIC.includes(pathname)) return NextResponse.next();

  if (!signedIn) {
    const url = new URL('/login', request.url);
    if (pathname !== '/') url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Pages only: not the API proxy, Next's own assets, or files with an extension.
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};

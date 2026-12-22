import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('access_token')?.value;

  // Protected app routes requiring authentication
  const protectedRoutes = ['/profile', '/pets', '/feed', '/messages', '/matchmaking'];
  const isProtectedRoute = protectedRoutes.some(path => request.nextUrl.pathname.startsWith(path));

  if (isProtectedRoute && !token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Inject Authorization header for all API proxy requests
  const requestHeaders = new Headers(request.headers);
  if (token) {
    requestHeaders.set('Authorization', `Bearer ${token}`);
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    '/profile/:path*',
    '/pets/:path*',
    '/pets',
    '/feed/:path*',
    '/feed',
    '/messages/:path*',
    '/messages',
    '/matchmaking/:path*',
    '/matchmaking',
    '/login',
    '/signup',
    '/',
    '/api/:path*',
  ],
};

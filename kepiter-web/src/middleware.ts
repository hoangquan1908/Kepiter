import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const token = request.cookies.get('token')?.value
  const { pathname } = request.nextUrl

  // Protected routes
  const protectedRoutes = ['/dashboard', '/history', '/stats', '/profile', '/chat', '/transactions']
  
  // Auth routes (where logged in users shouldn't go)
  const authRoutes = ['/auth/login', '/auth/register']

  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route))
  const isAuthRoute = authRoutes.some(route => pathname.startsWith(route))

  if (isProtectedRoute && !token) {
    // Redirect to login if no token and trying to access protected route
    return NextResponse.redirect(new URL('/auth/login', request.url))
  }

  if (isAuthRoute && token) {
    // Redirect to dashboard if trying to access login/register while already logged in
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/dashboard', '/dashboard/:path*',
    '/history', '/history/:path*',
    '/stats', '/stats/:path*',
    '/profile', '/profile/:path*',
    '/chat', '/chat/:path*',
    '/transactions', '/transactions/:path*',
    '/auth/:path*',
  ],
}

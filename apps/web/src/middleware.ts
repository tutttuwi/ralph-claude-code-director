import { NextResponse, type NextRequest } from 'next/server';

/**
 * Optional Basic auth gate. Disabled when BASIC_AUTH_USER/BASIC_AUTH_PASS
 * are unset, so localhost-only deploys keep working as before.
 *
 * Internal runtime callbacks bypass this gate via `x-runtime-token`.
 */
export function middleware(req: NextRequest) {
  const user = process.env.BASIC_AUTH_USER;
  const pass = process.env.BASIC_AUTH_PASS;
  if (!user || !pass) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith('/api/internal/')) {
    return NextResponse.next();
  }

  const auth = req.headers.get('authorization') ?? '';
  if (auth.startsWith('Basic ')) {
    try {
      const decoded = atob(auth.slice('Basic '.length));
      const [u, p] = decoded.split(':');
      if (u === user && p === pass) return NextResponse.next();
    } catch {
      // fallthrough
    }
  }
  return new NextResponse('Authentication required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Ralph Director"' },
  });
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico).*)'],
};

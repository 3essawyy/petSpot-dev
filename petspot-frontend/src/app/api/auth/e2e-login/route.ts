import { NextResponse } from 'next/server';

const API_URL = process.env.API_URL || 'http://127.0.0.1:3001/api/v1';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const token = request.headers.get('x-e2e-token') || process.env.E2E_MASTER_TOKEN || '';

    const response = await fetch(`${API_URL}/auth/e2e-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-e2e-token': token,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    // Success: Extract tokens and set HTTP-only cookies
    const accessToken = data.data.access_token;
    const refreshToken = data.data.refresh_token;

    const res = NextResponse.json({
      status: 'success',
      data: {
        user: data.data.user,
        access_token: accessToken,
        refresh_token: refreshToken,
      },
    });

    // Secure HTTP-only cookies
    res.cookies.set('access_token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60, // 1 hour
    });

    res.cookies.set('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60, // 7 days
    });

    return res;
  } catch (error) {
    const err = error as Error;
    console.error('E2E Login Route Error:', err);
    return NextResponse.json(
      { status: 'error', message: err?.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

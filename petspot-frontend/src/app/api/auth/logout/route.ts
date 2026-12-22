import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const API_URL = process.env.API_URL || 'http://127.0.0.1:3001/api/v1';

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('access_token')?.value;

    // Call backend to invalidate refresh token if it exists (optional but good practice)
    if (token) {
      // Best effort backend call
      fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }).catch(err => console.error('Failed to notify backend of logout:', err));
    }

    const res = NextResponse.json({ status: 'success', message: 'Logged out successfully' });

    // Clear cookies
    res.cookies.delete('access_token');
    res.cookies.delete('refresh_token');

    return res;
  } catch (error) {
    console.error('Logout Route Error:', error);
    return NextResponse.json(
      { status: 'error', message: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

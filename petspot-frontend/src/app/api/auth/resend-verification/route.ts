import { NextResponse } from 'next/server';

const API_URL = process.env.API_URL || 'http://127.0.0.1:3001/api/v1';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const response = await fetch(`${API_URL}/auth/resend-verification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    return NextResponse.json(data, { status: response.status });
  } catch (error: unknown) {
    console.error('Resend Verification Proxy Error:', error);
    return NextResponse.json(
      { status: 'error', message: 'Failed to connect to resend verification server' },
      { status: 500 }
    );
  }
}

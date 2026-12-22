import { render, screen, fireEvent } from '@testing-library/react';
import { AuthUI } from './auth-fuse';
import { expect, test, vi } from 'vitest';

// Mock Next.js router
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
    refresh: vi.fn(),
  })
}));

test('renders sign in form by default', () => {
  render(<AuthUI />);
  expect(screen.getByRole('heading', { name: /Sign in to your account/i })).toBeInTheDocument();
});

test('toggles to sign up form', () => {
  render(<AuthUI />);
  const toggleBtn = screen.getByRole('button', { name: /Sign up/i });
  fireEvent.click(toggleBtn);
  expect(screen.getByRole('heading', { name: /Create an account/i })).toBeInTheDocument();
});

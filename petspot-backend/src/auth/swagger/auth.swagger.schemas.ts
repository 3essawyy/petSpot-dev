/**
 * Shared OpenAPI response schema examples used across the Auth controller.
 * Centralised here to keep the controller clean.
 *
 * Profile-related schemas (MeResponseSchema, AvatarUploadResponseSchema) have
 * moved to: src/users/swagger/users.swagger.schemas.ts
 */

// ─── Success wrapper shape ────────────────────────────────────────────────────
export const successWrap = (data: object) => ({
  status: 'success',
  data,
});

// ─── Standard error shapes ────────────────────────────────────────────────────
export const ValidationErrorSchema = {
  example: {
    status: 'error',
    code: 'HTTP_EXCEPTION',
    message: 'Validation failed',
    details: undefined,
  },
};

export const UnauthorizedSchema = {
  example: {
    status: 'error',
    code: 'HTTP_EXCEPTION',
    message: 'Invalid or expired token',
  },
};

export const ForbiddenSchema = {
  example: {
    status: 'error',
    code: 'HTTP_EXCEPTION',
    message: 'Account is suspended',
  },
};

// ─── Auth response examples ───────────────────────────────────────────────────

export const SignupResponseSchema = {
  example: successWrap({
    user: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'johndoe@example.com',
      display_name: 'John Doe',
    },
    message: 'Verification email sent. Please check your inbox.',
  }),
};

export const LoginResponseSchema = {
  example: successWrap({
    access_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    refresh_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    expires_at: 1718100000,
    user: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'johndoe@example.com',
      display_name: 'John Doe',
      roles: ['owner'],
      account_type: 'pet_owner',
    },
  }),
};

export const RefreshResponseSchema = {
  example: successWrap({
    access_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...(new)',
    refresh_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...(new)',
    expires_at: 1718200000,
  }),
};

export const MessageResponseSchema = (message: string) => ({
  example: successWrap({ message }),
});

export const ConflictEmailSchema = {
  example: {
    status: 'error',
    code: 'HTTP_EXCEPTION',
    message: 'EMAIL_ALREADY_EXISTS',
  },
};

export const InvalidCredentialsSchema = {
  example: {
    status: 'error',
    code: 'HTTP_EXCEPTION',
    message: 'INVALID_CREDENTIALS',
  },
};

export const AccountSuspendedSchema = {
  example: {
    status: 'error',
    code: 'HTTP_EXCEPTION',
    message: 'ACCOUNT_SUSPENDED',
  },
};

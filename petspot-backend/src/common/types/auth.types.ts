export type UserRole = 'owner' | 'service_provider' | 'vendor' | 'moderator' | 'admin';

export type AccountType = 'pet_owner' | 'service_provider' | 'vendor';

export interface AuthUser {
  id: string;
  email: string;
  roles: UserRole[];
  account_type: AccountType;
  display_name: string;
  is_verified: boolean;
  is_active: boolean;
  is_suspended: boolean;
}

// Augment express Request via module augmentation (avoids the namespace lint rule)
import 'express';

declare module 'express' {
  interface Request {
    user?: AuthUser;
  }
}


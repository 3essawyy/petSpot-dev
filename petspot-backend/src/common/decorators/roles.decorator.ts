import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../types/auth.types';

export const ROLES_KEY = 'roles';

/**
 * @Roles(...roles) — restricts a route to users who have at least one of the specified roles.
 *
 * Must be used together with @UseGuards(AuthGuard, RolesGuard).
 *
 * @example
 * @Roles('admin', 'moderator')
 * @UseGuards(AuthGuard, RolesGuard)
 * @Get('admin-only')
 * adminRoute() { ... }
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

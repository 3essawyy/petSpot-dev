import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { SupabaseService } from '../../supabase/supabase.service';
import { AuthUser } from '../types/auth.types';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly supabaseService: SupabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException('No authentication token provided');
    }

    const supabase = this.supabaseService.getClient();
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Fetch the full profile from the profiles table
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, display_name, account_type, roles, is_verified, is_active, is_suspended')
      .eq('id', data.user.id)
      .single();

    if (profileError || !profile) {
      throw new UnauthorizedException('User profile not found');
    }

    if (!profile.is_active) {
      throw new UnauthorizedException('Account has been deactivated');
    }

    if (profile.is_suspended) {
      throw new UnauthorizedException('Account is suspended');
    }

    request.user = {
      id: data.user.id,
      email: data.user.email ?? '',
      roles: profile.roles,
      account_type: profile.account_type,
      display_name: profile.display_name,
      is_verified: profile.is_verified,
      is_active: profile.is_active,
      is_suspended: profile.is_suspended,
    } as AuthUser;

    return true;
  }

  private extractBearerToken(request: Request): string | null {
    const authorization = request.headers['authorization'];
    if (!authorization || !authorization.startsWith('Bearer ')) {
      return null;
    }
    return authorization.substring(7);
  }
}

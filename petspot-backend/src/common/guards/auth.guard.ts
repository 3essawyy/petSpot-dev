import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import { Profile } from '../../auth/entities/profile.entity';
import { AuthUser } from '../types/auth.types';

interface JwtPayload {
  sub: string;
  roles: string[];
  account_type: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(Profile)
    private readonly profilesRepo: Repository<Profile>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException('No authentication token provided');
    }

    let payload: JwtPayload;
    try {
      const secret = this.configService.get<string>('JWT_SECRET') ?? '';
      payload = jwt.verify(token, secret) as JwtPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    const profile = await this.profilesRepo.findOne({
      where: { id: payload.sub },
    });

    if (!profile) {
      throw new UnauthorizedException('User profile not found');
    }

    if (!profile.is_active) {
      throw new UnauthorizedException('Account has been deactivated');
    }

    if (profile.is_suspended) {
      throw new UnauthorizedException('Account is suspended');
    }

    // Attach typed user to request — available in controllers via @CurrentUser()
    (request as Request & { user: AuthUser }).user = {
      id: profile.id,
      email: '', // not in select — comes from JWT payload if needed
      roles: profile.roles as AuthUser['roles'],
      account_type: profile.account_type as AuthUser['account_type'],
      display_name: profile.display_name,
      is_verified: profile.is_verified,
      is_active: profile.is_active,
      is_suspended: profile.is_suspended,
    };

    return true;
  }

  private extractBearerToken(request: Request): string | null {
    const authorization = request.headers['authorization'];
    if (authorization && authorization.startsWith('Bearer ')) {
      return authorization.substring(7);
    }
    const cookieHeader = request.headers['cookie'];
    if (cookieHeader) {
      const match = cookieHeader.match(/(?:^|;\s*)access_token=([^;]+)/);
      if (match) {
        return match[1];
      }
    }
    return null;
  }
}

import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { SendPhoneOtpDto, VerifyPhoneOtpDto } from './dto/phone-otp.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { AvatarUploadDto, DeleteAccountDto, DeviceTokenDto } from './dto/misc.dto';
import { AccountType, UserRole } from '../common/types/auth.types';

// Role defaults per account type
const ROLE_MAP: Record<AccountType, UserRole[]> = {
  pet_owner: ['owner'],
  service_provider: ['service_provider'],
  vendor: ['vendor'],
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly configService: ConfigService,
  ) {}

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/signup
  // ─────────────────────────────────────────────────────────────────────────────
  async signup(dto: SignupDto) {
    const supabase = this.supabaseService.getClient();

    // 1. Create auth user in Supabase Auth
    const { data, error } = await supabase.auth.signUp({
      email: dto.email,
      password: dto.password,
      options: {
        data: {
          display_name: dto.display_name,
          account_type: dto.account_type,
        },
      },
    });

    if (error) {
      if (error.message.toLowerCase().includes('already registered')) {
        throw new ConflictException('EMAIL_ALREADY_EXISTS');
      }
      throw new BadRequestException(error.message);
    }

    if (!data.user) {
      throw new BadRequestException('Signup failed — no user returned');
    }

    const userId = data.user.id;
    const roles = ROLE_MAP[dto.account_type];

    // 2. Upsert profiles row (safety net in case the DB trigger didn't fire)
    const { error: profileError } = await supabase.from('profiles').upsert(
      {
        id: userId,
        display_name: dto.display_name,
        account_type: dto.account_type,
        phone: dto.phone ?? null,
        roles,
        is_active: true,
        is_verified: false,
      },
      { onConflict: 'id' },
    );

    if (profileError) {
      this.logger.error(`Failed to upsert profile for ${userId}: ${profileError.message}`);
    }

    return {
      user: {
        id: userId,
        email: data.user.email,
        display_name: dto.display_name,
      },
      message: 'Verification email sent. Please check your inbox.',
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/login
  // ─────────────────────────────────────────────────────────────────────────────
  async login(dto: LoginDto) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: dto.email,
      password: dto.password,
    });

    if (error || !data.user) {
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }

    // Check profile status
    const { data: profile } = await supabase
      .from('profiles')
      .select('is_active, is_suspended, display_name, roles, account_type')
      .eq('id', data.user.id)
      .single();

    if (profile) {
      if (!profile.is_active) {
        throw new ForbiddenException('ACCOUNT_DELETED');
      }
      if (profile.is_suspended) {
        throw new ForbiddenException('ACCOUNT_SUSPENDED');
      }

      // Update last_login_at
      await supabase
        .from('profiles')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', data.user.id);
    }

    return {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
      user: {
        id: data.user.id,
        email: data.user.email,
        display_name: profile?.display_name,
        roles: profile?.roles,
        account_type: profile?.account_type,
      },
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/refresh
  // ─────────────────────────────────────────────────────────────────────────────
  async refreshToken(dto: RefreshTokenDto) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: dto.refresh_token,
    });

    if (error || !data.session) {
      throw new UnauthorizedException('INVALID_REFRESH_TOKEN');
    }

    return {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/logout
  // ─────────────────────────────────────────────────────────────────────────────
  async logout(userId: string, accessToken: string, allDevices: boolean) {
    const supabase = this.supabaseService.getClient();

    // Use a user-scoped client to sign out only this session
    const { createClient } = await import('@supabase/supabase-js');
    const userClient = createClient(
      this.configService.get<string>('SUPABASE_URL') ?? '',
      this.configService.get<string>('SUPABASE_ANON_KEY') ?? '',
    );
    await userClient.auth.setSession({
      access_token: accessToken,
      refresh_token: '',
    });

    const scope = allDevices ? 'global' : 'local';
    await userClient.auth.signOut({ scope });

    if (allDevices) {
      // Remove all device tokens from profile
      await supabase
        .from('profiles')
        .update({ device_tokens: [] })
        .eq('id', userId);
    }

    return { message: 'Logged out successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/forgot-password
  // ─────────────────────────────────────────────────────────────────────────────
  async forgotPassword(dto: ForgotPasswordDto) {
    const supabase = this.supabaseService.getClient();

    // Intentionally swallow errors to prevent email enumeration
    await supabase.auth.resetPasswordForEmail(dto.email, {
      redirectTo: `${this.configService.get<string>('APP_URL') ?? 'http://localhost:3000'}/auth/reset-password`,
    });

    return { message: 'Reset email sent if account exists' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/reset-password
  // ─────────────────────────────────────────────────────────────────────────────
  async resetPassword(dto: ResetPasswordDto) {
    const supabase = this.supabaseService.getClient();

    // Exchange the OTP access_token for a session, then update the password
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: dto.access_token,
      refresh_token: '',
    });

    if (sessionError) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    const { error } = await supabase.auth.updateUser({ password: dto.new_password });

    if (error) {
      throw new BadRequestException(error.message);
    }

    return { message: 'Password updated successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/verify-email
  // ─────────────────────────────────────────────────────────────────────────────
  async verifyEmail(dto: VerifyEmailDto) {
    const supabase = this.supabaseService.getClient();

    const { error } = await supabase.auth.verifyOtp({
      token_hash: dto.token,
      type: 'email',
    });

    if (error) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    return { message: 'Email verified successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/phone/send-otp
  // ─────────────────────────────────────────────────────────────────────────────
  async sendPhoneOtp(dto: SendPhoneOtpDto) {
    const supabase = this.supabaseService.getClient();

    const { error } = await supabase.auth.signInWithOtp({ phone: dto.phone });

    if (error) {
      throw new BadRequestException(error.message);
    }

    return { message: 'OTP sent' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/phone/verify-otp
  // ─────────────────────────────────────────────────────────────────────────────
  async verifyPhoneOtp(userId: string, dto: VerifyPhoneOtpDto) {
    const supabase = this.supabaseService.getClient();

    const { error } = await supabase.auth.verifyOtp({
      phone: dto.phone,
      token: dto.token,
      type: 'sms',
    });

    if (error) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    // Mark profile as phone-verified
    await supabase
      .from('profiles')
      .update({ phone: dto.phone, is_verified: true })
      .eq('id', userId);

    return { message: 'Phone verified successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // GET /auth/me
  // ─────────────────────────────────────────────────────────────────────────────
  async getMe(userId: string) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('profiles')
      .select(
        `
        id, display_name, bio, avatar_url, account_type, roles,
        phone, location_city, is_verified, is_active, is_suspended,
        pet_count, follower_count, following_count,
        notification_preferences, created_at, last_login_at
      `,
      )
      .eq('id', userId)
      .single();

    if (error || !data) {
      throw new NotFoundException('User profile not found');
    }

    return data;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PATCH /auth/me
  // ─────────────────────────────────────────────────────────────────────────────
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('profiles')
      .update({ ...dto, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select(
        `
        id, display_name, bio, avatar_url, account_type, roles,
        phone, location_city, is_verified, notification_preferences, updated_at
      `,
      )
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }

    return data;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/upload-avatar
  // ─────────────────────────────────────────────────────────────────────────────
  async getAvatarUploadUrl(userId: string, dto: AvatarUploadDto) {
    const supabase = this.supabaseService.getClient();

    const ext = dto.mime_type.split('/')[1]; // e.g. 'jpeg'
    const key = `avatars/${userId}/profile.${ext}`;

    // Generate a signed upload URL via Supabase Storage
    const { data, error } = await supabase.storage
      .from('petspot-media')
      .createSignedUploadUrl(key);

    if (error) {
      throw new BadRequestException(`Failed to generate upload URL: ${error.message}`);
    }

    const cloudFrontDomain = this.configService.get<string>('CLOUDFRONT_DOMAIN') ?? '';
    const cdnUrl = cloudFrontDomain ? `https://${cloudFrontDomain}/${key}` : data.signedUrl;

    return {
      upload_url: data.signedUrl,
      cdn_url: cdnUrl,
      token: data.token,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // DELETE /auth/account
  // ─────────────────────────────────────────────────────────────────────────────
  async deleteAccount(userId: string, _dto: DeleteAccountDto) {
    const supabase = this.supabaseService.getClient();

    // Soft delete — set is_active = false, schedule hard delete via pg_cron
    const { error } = await supabase
      .from('profiles')
      .update({
        is_active: false,
        deleted_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (error) {
      throw new BadRequestException(error.message);
    }

    return {
      message: 'Account scheduled for deletion. You have 30 days to recover.',
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/device-token
  // ─────────────────────────────────────────────────────────────────────────────
  async registerDeviceToken(userId: string, dto: DeviceTokenDto) {
    const supabase = this.supabaseService.getClient();

    // Fetch current device_tokens array
    const { data: profile } = await supabase
      .from('profiles')
      .select('device_tokens')
      .eq('id', userId)
      .single();

    const existing: Array<{ token: string; platform: string }> = profile?.device_tokens ?? [];

    // Upsert by token (replace if exists, add if new)
    const updated = [
      ...existing.filter((t) => t.token !== dto.token),
      { token: dto.token, platform: dto.platform },
    ];

    await supabase.from('profiles').update({ device_tokens: updated }).eq('id', userId);

    return { message: 'Device token registered' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // DELETE /auth/device-token
  // ─────────────────────────────────────────────────────────────────────────────
  async removeDeviceToken(userId: string, token: string) {
    const supabase = this.supabaseService.getClient();

    const { data: profile } = await supabase
      .from('profiles')
      .select('device_tokens')
      .eq('id', userId)
      .single();

    const existing: Array<{ token: string; platform: string }> = profile?.device_tokens ?? [];
    const updated = existing.filter((t) => t.token !== token);

    await supabase.from('profiles').update({ device_tokens: updated }).eq('id', userId);

    return { message: 'Device token removed' };
  }
}

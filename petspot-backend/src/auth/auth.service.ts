import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password.dto';
import { SendPhoneOtpDto, VerifyPhoneOtpDto } from './dto/phone-otp.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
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

    // Mark profile as phone-verified (side-effect of identity verification)
    await supabase
      .from('profiles')
      .update({ phone: dto.phone, is_verified: true })
      .eq('id', userId);

    return { message: 'Phone verified successfully' };
  }
}

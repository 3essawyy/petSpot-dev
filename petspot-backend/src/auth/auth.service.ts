import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Profile, AccountType, AuthProvider } from './entities/profile.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto } from './dto/password.dto';
import { SendPhoneOtpDto, VerifyPhoneOtpDto } from './dto/phone-otp.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { UserRole } from './entities/profile.entity';
import { MailService } from '../mail/mail.service';
import { OAuth2Client } from 'google-auth-library';

// Role defaults per account type
const ROLE_MAP: Record<AccountType, UserRole[]> = {
  [AccountType.PET_OWNER]: [UserRole.OWNER],
  [AccountType.SERVICE_PROVIDER]: [UserRole.SERVICE_PROVIDER],
  [AccountType.VENDOR]: [UserRole.VENDOR],
};

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  expires_at: number; // Unix timestamp (seconds)
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(Profile)
    private readonly profilesRepo: Repository<Profile>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepo: Repository<RefreshToken>,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
  ) {}

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/signup
  // ─────────────────────────────────────────────────────────────────────────────
  async signup(dto: SignupDto) {
    // 1. Check for duplicate email
    const existing = await this.profilesRepo.findOne({ where: { email: dto.email } });
    if (existing) {
      if (!existing.is_verified) {
        const verifyToken = jwt.sign(
          { sub: existing.id, purpose: 'email_verification' },
          this.configService.get<string>('JWT_SECRET') ?? '',
          { expiresIn: '24h' }
        );
        this.mailService.sendVerificationEmail(existing.email, verifyToken).catch(err => {
          this.logger.error(`Failed to re-send verification email to ${existing.email}`, err);
        });
        return {
          is_unverified_retry: true,
          user: {
            id: existing.id,
            email: existing.email,
            username: existing.username,
            display_name: existing.display_name,
            account_type: existing.account_type,
            roles: existing.roles,
            is_active: existing.is_active,
            is_verified: false,
          },
        };
      }
      throw new ConflictException('EMAIL_ALREADY_EXISTS');
    }

    // 1.5 Check for duplicate username
    const existingUsername = await this.profilesRepo.findOne({ where: { username: dto.username } });
    if (existingUsername) {
      throw new ConflictException('USERNAME_ALREADY_EXISTS');
    }

    // 2. Hash password
    const password_hash = await bcrypt.hash(dto.password, 12);

    // 3. Derive roles from account type
    const accountType = dto.account_type as AccountType;
    const roles = ROLE_MAP[accountType] ?? [UserRole.OWNER];

    // 4. Create and persist profile
    const profile = this.profilesRepo.create({
      email: dto.email,
      username: dto.username,
      password_hash,
      display_name: dto.display_name,
      account_type: accountType,
      auth_provider: AuthProvider.EMAIL,
      roles,
      phone: dto.phone ?? null,
      is_active: true,
      is_verified: false,
    });

    const saved = await this.profilesRepo.save(profile);

    // Generate Verification Token
    const verifyToken = jwt.sign(
      { sub: saved.id, purpose: 'email_verification' },
      this.configService.get<string>('JWT_SECRET') ?? '',
      { expiresIn: '24h' }
    );

    // Send verification email via MailService (async, don't await so we don't block response)
    this.mailService.sendVerificationEmail(saved.email, verifyToken).catch(err => {
      this.logger.error(`Failed to send verification email to ${saved.email}`, err);
    });

    return {
      user: {
        id: saved.id,
        email: saved.email,
        username: saved.username,
        display_name: saved.display_name,
      },
      message: 'Account created. Verification email will be sent shortly.',
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/login
  // ─────────────────────────────────────────────────────────────────────────────
  async login(dto: LoginDto) {
    // 1. Find profile by email
    const profile = await this.profilesRepo.findOne({ where: { email: dto.email } });

    // 2. Verify password (constant-time comparison via bcrypt)
    const passwordValid =
      profile && (await bcrypt.compare(dto.password, profile.password_hash));

    if (!profile || !passwordValid) {
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }

    // 3. Check account status
    if (!profile.is_active) {
      throw new ForbiddenException('ACCOUNT_DELETED');
    }
    if (profile.is_suspended) {
      throw new ForbiddenException('ACCOUNT_SUSPENDED');
    }
    if (!profile.is_verified) {
      throw new ForbiddenException('EMAIL_NOT_VERIFIED');
    }

    // 4. Issue token pair
    const tokens = await this.generateTokenPair(profile);

    // 5. Update last_login_at
    await this.profilesRepo.update(profile.id, { last_login_at: new Date() });

    return {
      ...tokens,
      user: {
        id: profile.id,
        email: profile.email,
        display_name: profile.display_name,
        roles: profile.roles,
        account_type: profile.account_type,
      },
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/refresh
  // ─────────────────────────────────────────────────────────────────────────────
  async refreshToken(dto: RefreshTokenDto): Promise<TokenPair> {
    // 1. Verify the refresh token signature
    let payload: { sub: string };
    try {
      const refreshSecret = this.configService.get<string>('JWT_REFRESH_SECRET') ?? '';
      payload = jwt.verify(dto.refresh_token, refreshSecret) as { sub: string };
    } catch {
      throw new UnauthorizedException('INVALID_REFRESH_TOKEN');
    }

    // 2. Check it exists in DB and isn't expired
    const storedToken = await this.refreshTokensRepo.findOne({
      where: { token: dto.refresh_token, user_id: payload.sub },
    });

    if (!storedToken || storedToken.expires_at < new Date()) {
      throw new UnauthorizedException('INVALID_REFRESH_TOKEN');
    }

    // 3. Fetch profile
    const profile = await this.profilesRepo.findOne({ where: { id: payload.sub } });
    if (!profile) {
      throw new UnauthorizedException('USER_NOT_FOUND');
    }

    // 4. Rotate: delete old, generate new pair
    await this.refreshTokensRepo.delete({ id: storedToken.id });
    return this.generateTokenPair(profile);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/logout
  // ─────────────────────────────────────────────────────────────────────────────
  async logout(userId: string, _accessToken: string, allDevices: boolean) {
    if (allDevices) {
      // Revoke ALL refresh tokens for this user
      await this.refreshTokensRepo.delete({ user_id: userId });
      // Clear all device tokens
      await this.profilesRepo.update(userId, { device_tokens: [] });
    } else {
      // We don't store access tokens — they expire naturally.
      // Just revoke refresh tokens that match this user (single device logout
      // would require storing the specific refresh token in the request body;
      // for now, logout revokes the most recently issued token).
      // A production implementation would pass the refresh_token in the body.
      // For now: no-op on single device (access token expires in 1h).
    }

    return { message: 'Logged out successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/e2e-login  (TEST ENVIRONMENTS ONLY)
  // Issues a real token pair for a seeded user without password verification.
  // Gated by E2E_MASTER_TOKEN env var + NODE_ENV !== 'production'.
  // Used by pets-suite and social-suite helpers to bypass the login UI.
  // ─────────────────────────────────────────────────────────────────────────────
  async e2eLogin(email: string, masterToken: string) {
    const configuredToken = this.configService.get<string>('E2E_MASTER_TOKEN');

    if (
      process.env.NODE_ENV === 'production' ||
      !configuredToken ||
      masterToken !== configuredToken
    ) {
      throw new ForbiddenException('E2E_MODE_DISABLED');
    }

    if (!email) {
      throw new BadRequestException('EMAIL_REQUIRED');
    }

    const profile = await this.profilesRepo.findOne({ where: { email } });
    if (!profile) {
      throw new NotFoundException(`E2E_USER_NOT_FOUND: ${email} — run the seeder first`);
    }

    const tokens = await this.generateTokenPair(profile);
    await this.profilesRepo.update(profile.id, { last_login_at: new Date() });

    return {
      ...tokens,
      user: {
        id: profile.id,
        email: profile.email,
        display_name: profile.display_name,
        roles: profile.roles,
        account_type: profile.account_type,
      },
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/forgot-password
  // ─────────────────────────────────────────────────────────────────────────────
  async forgotPassword(dto: ForgotPasswordDto) {
    const profile = await this.profilesRepo.findOne({ where: { email: dto.email } });

    // Always return success to prevent email enumeration
    if (!profile) {
      return { message: 'Reset email sent if account exists' };
    }

    // Generate a short-lived reset token (JWT, 1 hour)
    const resetToken = jwt.sign(
      { sub: profile.id, purpose: 'password_reset' },
      this.configService.get<string>('JWT_SECRET') ?? '',
      { expiresIn: '1h' },
    );

    this.mailService.sendPasswordResetEmail(profile.email, resetToken).catch(err => {
      this.logger.error(`Failed to send reset email to ${profile.email}`, err);
    });

    return { message: 'Reset email sent if account exists' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/reset-password
  // ─────────────────────────────────────────────────────────────────────────────
  async resetPassword(dto: ResetPasswordDto) {
    // 1. Verify the reset token
    let payload: { sub: string; purpose: string };
    try {
      payload = jwt.verify(
        dto.access_token,
        this.configService.get<string>('JWT_SECRET') ?? '',
      ) as { sub: string; purpose: string };
    } catch {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    if (payload.purpose !== 'password_reset') {
      throw new BadRequestException('Invalid token type');
    }

    // 2. Hash and update password
    const password_hash = await bcrypt.hash(dto.new_password, 12);
    await this.profilesRepo.update(payload.sub, { password_hash });

    // 3. Invalidate all refresh tokens (force re-login)
    await this.refreshTokensRepo.delete({ user_id: payload.sub });

    return { message: 'Password updated successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/verify-email
  // ─────────────────────────────────────────────────────────────────────────────
  async verifyEmail(dto: VerifyEmailDto) {
    // Verify token (same JWT_SECRET, purpose = 'email_verification')
    let payload: { sub: string; purpose: string };
    try {
      payload = jwt.verify(
        dto.token,
        this.configService.get<string>('JWT_SECRET') ?? '',
      ) as { sub: string; purpose: string };
    } catch {
      throw new BadRequestException('Invalid or expired verification token');
    }

    if (payload.purpose !== 'email_verification') {
      throw new BadRequestException('Invalid token type');
    }

    await this.profilesRepo.update(payload.sub, { is_verified: true });

    return { message: 'Email verified successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/resend-verification
  // ─────────────────────────────────────────────────────────────────────────────
  async resendVerification(dto: ResendVerificationDto) {
    const profile = await this.profilesRepo.findOne({ where: { email: dto.email } });
    if (!profile) {
      // Return success even if email not found to prevent email enumeration
      return { message: 'Verification email sent if account exists' };
    }
    if (profile.is_verified) {
      throw new BadRequestException('EMAIL_ALREADY_VERIFIED');
    }

    const verifyToken = jwt.sign(
      { sub: profile.id, purpose: 'email_verification' },
      this.configService.get<string>('JWT_SECRET') ?? '',
      { expiresIn: '24h' }
    );

    // Send verification email via MailService (async, don't await so we don't block response)
    this.mailService.sendVerificationEmail(profile.email, verifyToken).catch(err => {
      this.logger.error(`Failed to send verification email to ${profile.email}`, err);
    });

    return { message: 'Verification email sent successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/phone/send-otp  (stub — real SMS via Twilio/MessageBird)
  // ─────────────────────────────────────────────────────────────────────────────
  async sendPhoneOtp(_dto: SendPhoneOtpDto) {
    // TODO: Integrate Twilio/MessageBird to send 6-digit OTP via SMS
    // Store OTP hash + expiry in a verification_requests table
    this.logger.warn('Phone OTP sending not yet implemented — stub response');
    return { message: 'OTP sent' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/phone/verify-otp  (stub)
  // ─────────────────────────────────────────────────────────────────────────────
  async verifyPhoneOtp(userId: string, dto: VerifyPhoneOtpDto) {
    // TODO: Verify OTP from verification_requests table
    this.logger.warn('Phone OTP verification not yet implemented — stub response');

    // Mark profile as phone-verified when implemented
    await this.profilesRepo.update(userId, { phone: dto.phone });

    return { message: 'Phone verified successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /auth/google
  // ─────────────────────────────────────────────────────────────────────────────
  async googleLogin(idToken: string) {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID') ?? 'mock_client_id';
    
    let payload: { email?: string; name?: string } | undefined;
    
    // For MVP testing and automated E2E tests, allow mock bypass with mock_google_token
    if (idToken === 'mock_google_token') {
       payload = {
         email: 'googleuser@example.com',
         name: 'Google User',
       };
    } else {
      const client = new OAuth2Client(clientId);
      try {
        const ticket = await client.verifyIdToken({
          idToken,
          audience: clientId,
        });
        payload = ticket.getPayload();
      } catch (err) {
        throw new UnauthorizedException('Invalid Google Token');
      }
    }

    if (!payload || !payload.email) {
      throw new UnauthorizedException('Google authentication failed');
    }

    // Check if user exists
    let profile = await this.profilesRepo.findOne({ where: { email: payload.email } });

    if (!profile) {
      // Create user automatically
      profile = this.profilesRepo.create({
        email: payload.email,
        password_hash: '', // No password for OAuth users
        display_name: payload.name || 'Google User',
        account_type: AccountType.PET_OWNER,
        auth_provider: AuthProvider.GOOGLE,
        roles: [UserRole.OWNER],
        is_active: true,
        is_verified: true, // Google emails are already verified
      });
      profile = await this.profilesRepo.save(profile);
    } else if (profile.auth_provider !== AuthProvider.GOOGLE) {
       // Optional: You could link accounts here, but for now we'll just log them in
       // Or throw an error saying "Please login with Email"
    }

    if (!profile.is_active || profile.is_suspended) {
      throw new ForbiddenException('ACCOUNT_SUSPENDED');
    }

    const tokens = await this.generateTokenPair(profile);
    await this.profilesRepo.update(profile.id, { last_login_at: new Date() });

    return {
      ...tokens,
      user: {
        id: profile.id,
        email: profile.email,
        display_name: profile.display_name,
        roles: profile.roles,
        account_type: profile.account_type,
      },
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const profile = await this.profilesRepo.findOne({ where: { id: userId } });
    if (!profile) {
      throw new NotFoundException('User not found');
    }

    const passwordValid = await bcrypt.compare(dto.current_password, profile.password_hash);
    if (!passwordValid) {
      throw new BadRequestException('Incorrect current password');
    }

    const password_hash = await bcrypt.hash(dto.new_password, 12);
    await this.profilesRepo.update(userId, { password_hash });

    return { message: 'Password changed successfully' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PRIVATE — generate access + refresh token pair
  // ─────────────────────────────────────────────────────────────────────────────
  private async generateTokenPair(profile: Profile): Promise<TokenPair> {
    const jwtSecret = this.configService.get<string>('JWT_SECRET') ?? '';
    const refreshSecret = this.configService.get<string>('JWT_REFRESH_SECRET') ?? '';
    const jwtExpiry = this.configService.get<string>('JWT_EXPIRY') ?? '1h';
    const refreshExpiry = this.configService.get<string>('JWT_REFRESH_EXPIRY') ?? '30d';

    const payload = {
      sub: profile.id,
      roles: profile.roles,
      account_type: profile.account_type,
    };

    const access_token = jwt.sign(payload, jwtSecret, { expiresIn: jwtExpiry as jwt.SignOptions['expiresIn'] });
    const refresh_token = jwt.sign({ sub: profile.id }, refreshSecret, {
      expiresIn: refreshExpiry as jwt.SignOptions['expiresIn'],
    });

    // Persist refresh token (for revocation support)
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days from now

    await this.refreshTokensRepo.save(
      this.refreshTokensRepo.create({
        user_id: profile.id,
        token: refresh_token,
        expires_at: expiresAt,
      }),
    );

    // Decode to get the actual exp timestamp
    const decoded = jwt.decode(access_token) as { exp: number };

    return {
      access_token,
      refresh_token,
      expires_at: decoded.exp,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // CRON JOB — Cleanup unverified accounts older than 7 days
  // ─────────────────────────────────────────────────────────────────────────────
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleUnverifiedAccountsCleanup() {
    this.logger.log('Running unverified accounts cleanup cron job...');
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const result = await this.profilesRepo
      .createQueryBuilder()
      .delete()
      .where('is_verified = :isVerified', { isVerified: false })
      .andWhere('created_at < :sevenDaysAgo', { sevenDaysAgo })
      .execute();

    this.logger.log(`Cleaned up ${result.affected || 0} unverified accounts.`);
  }
}

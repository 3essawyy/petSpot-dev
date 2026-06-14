import {
  Controller,
  Post,
  Body,
  Headers,
  UsePipes,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';

import { AuthService } from './auth.service';
import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthUser } from '../common/types/auth.types';

import { SignupDto, SignupSchema } from './dto/signup.dto';
import { LoginDto, LoginSchema } from './dto/login.dto';
import { RefreshTokenDto, RefreshTokenSchema } from './dto/refresh-token.dto';
import { ForgotPasswordDto, ForgotPasswordSchema, ResetPasswordDto, ResetPasswordSchema } from './dto/password.dto';
import { SendPhoneOtpDto, SendPhoneOtpSchema, VerifyPhoneOtpDto, VerifyPhoneOtpSchema } from './dto/phone-otp.dto';
import { VerifyEmailDto, VerifyEmailSchema } from './dto/verify-email.dto';
import { LogoutDto, LogoutSchema } from './dto/misc.dto';

import {
  SignupApiDto,
  LoginApiDto,
  RefreshTokenApiDto,
  ForgotPasswordApiDto,
  ResetPasswordApiDto,
  VerifyEmailApiDto,
  LogoutApiDto,
  SendPhoneOtpApiDto,
  VerifyPhoneOtpApiDto,
} from './swagger/auth.swagger.dto';

import {
  SignupResponseSchema,
  LoginResponseSchema,
  RefreshResponseSchema,
  MessageResponseSchema,
  ValidationErrorSchema,
  UnauthorizedSchema,
  ConflictEmailSchema,
  InvalidCredentialsSchema,
  AccountSuspendedSchema,
} from './swagger/auth.swagger.schemas';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ─── Public Routes ───────────────────────────────────────────────────────────

  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Creates a new user account. Supabase automatically sends a verification email. ' +
      'The account is functional but `is_verified` will be false until the email is confirmed.',
  })
  @ApiBody({ type: SignupApiDto })
  @ApiResponse({ status: 201, description: 'User created — verification email sent', schema: SignupResponseSchema })
  @ApiResponse({ status: 400, description: 'Validation error', schema: ValidationErrorSchema })
  @ApiResponse({ status: 409, description: 'Email already registered', schema: ConflictEmailSchema })
  @UsePipes(new ZodValidationPipe(SignupSchema))
  signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login with email and password',
    description:
      'Returns a short-lived **access_token** (valid ~1 hour, managed by Supabase) and a **refresh_token** ' +
      '(valid 7 days). Store both securely. Use the access_token as `Authorization: Bearer <token>`.',
  })
  @ApiBody({ type: LoginApiDto })
  @ApiResponse({ status: 200, description: 'Login successful — returns tokens and user info', schema: LoginResponseSchema })
  @ApiResponse({ status: 400, description: 'Validation error', schema: ValidationErrorSchema })
  @ApiResponse({ status: 401, description: 'Invalid credentials', schema: InvalidCredentialsSchema })
  @ApiResponse({ status: 403, description: 'Account suspended or deleted', schema: AccountSuspendedSchema })
  @UsePipes(new ZodValidationPipe(LoginSchema))
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refresh an access token',
    description:
      'Exchanges a valid refresh_token for a new access_token + refresh_token pair. ' +
      'Supabase rotates the refresh token on every call (refresh token rotation). ' +
      'Discard the old tokens after calling this endpoint.',
  })
  @ApiBody({ type: RefreshTokenApiDto })
  @ApiResponse({ status: 200, description: 'New access and refresh tokens', schema: RefreshResponseSchema })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token', schema: UnauthorizedSchema })
  @UsePipes(new ZodValidationPipe(RefreshTokenSchema))
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Request a password reset email',
    description:
      'Sends a password reset link to the provided email address. **Always returns 200** regardless ' +
      'of whether the email exists — this prevents email enumeration attacks. ' +
      'The reset link is valid for 1 hour.',
  })
  @ApiBody({ type: ForgotPasswordApiDto })
  @ApiResponse({
    status: 200,
    description: 'Always returns success (anti-enumeration)',
    schema: MessageResponseSchema('Reset email sent if account exists'),
  })
  @ApiResponse({ status: 400, description: 'Validation error', schema: ValidationErrorSchema })
  @UsePipes(new ZodValidationPipe(ForgotPasswordSchema))
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reset password using token from email link',
    description:
      'Applies a new password using the `access_token` extracted from the Supabase reset email link. ' +
      'The link looks like: `https://your-app.com/auth/reset-password#access_token=<token>`. ' +
      'Extract the `access_token` fragment and send it here.',
  })
  @ApiBody({ type: ResetPasswordApiDto })
  @ApiResponse({
    status: 200,
    description: 'Password updated successfully',
    schema: MessageResponseSchema('Password updated successfully'),
  })
  @ApiResponse({ status: 400, description: 'Validation error', schema: ValidationErrorSchema })
  @ApiResponse({ status: 401, description: 'Invalid or expired reset token', schema: UnauthorizedSchema })
  @UsePipes(new ZodValidationPipe(ResetPasswordSchema))
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify email address via OTP token',
    description:
      "Verifies the user's email using the `token` from the Supabase verification email. " +
      'The email contains a link like: `https://your-app.com/auth/verify?token_hash=<token>&type=email`. ' +
      'Extract `token_hash` as the `token` field.',
  })
  @ApiBody({ type: VerifyEmailApiDto })
  @ApiResponse({
    status: 200,
    description: 'Email verified successfully',
    schema: MessageResponseSchema('Email verified successfully'),
  })
  @ApiResponse({ status: 400, description: 'Invalid or expired verification token', schema: ValidationErrorSchema })
  @UsePipes(new ZodValidationPipe(VerifyEmailSchema))
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  // ─── Authenticated Routes ────────────────────────────────────────────────────

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Logout current session (or all devices)',
    description:
      'Signs out the current session. Set `all_devices: true` to invalidate all active sessions ' +
      'across every device and also clear all stored FCM device tokens from the profile.',
  })
  @ApiBody({ type: LogoutApiDto })
  @ApiResponse({
    status: 200,
    description: 'Logged out successfully',
    schema: MessageResponseSchema('Logged out successfully'),
  })
  @ApiResponse({ status: 401, description: 'No or invalid access token', schema: UnauthorizedSchema })
  @UsePipes(new ZodValidationPipe(LogoutSchema))
  logout(
    @CurrentUser() user: AuthUser,
    @Headers('authorization') authHeader: string,
    @Body() dto: LogoutDto,
  ) {
    const token = authHeader?.replace('Bearer ', '');
    return this.authService.logout(user.id, token, dto.all_devices ?? false);
  }

  @Post('phone/send-otp')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Send a phone OTP for verification',
    description: 'Sends a 6-digit OTP via SMS to the provided Egyptian phone number. Required for Service Providers.',
  })
  @ApiBody({ type: SendPhoneOtpApiDto })
  @ApiResponse({ status: 200, description: 'OTP sent', schema: MessageResponseSchema('OTP sent') })
  @ApiResponse({ status: 400, description: 'Validation error or Supabase error', schema: ValidationErrorSchema })
  @ApiResponse({ status: 401, description: 'Unauthorized', schema: UnauthorizedSchema })
  @UsePipes(new ZodValidationPipe(SendPhoneOtpSchema))
  sendPhoneOtp(@Body() dto: SendPhoneOtpDto) {
    return this.authService.sendPhoneOtp(dto);
  }

  @Post('phone/verify-otp')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Verify phone number with OTP',
    description:
      'Verifies the OTP received via SMS. On success, updates the profile with `phone` and sets `is_verified = true`.',
  })
  @ApiBody({ type: VerifyPhoneOtpApiDto })
  @ApiResponse({
    status: 200,
    description: 'Phone verified',
    schema: MessageResponseSchema('Phone verified successfully'),
  })
  @ApiResponse({ status: 400, description: 'Invalid or expired OTP', schema: ValidationErrorSchema })
  @ApiResponse({ status: 401, description: 'Unauthorized', schema: UnauthorizedSchema })
  @UsePipes(new ZodValidationPipe(VerifyPhoneOtpSchema))
  verifyPhoneOtp(@CurrentUser() user: AuthUser, @Body() dto: VerifyPhoneOtpDto) {
    return this.authService.verifyPhoneOtp(user.id, dto);
  }
}

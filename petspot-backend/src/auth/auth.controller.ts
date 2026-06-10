import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Headers,
  UsePipes,
  UseGuards,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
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
import { UpdateProfileDto, UpdateProfileSchema } from './dto/update-profile.dto';
import { SendPhoneOtpDto, SendPhoneOtpSchema, VerifyPhoneOtpDto, VerifyPhoneOtpSchema } from './dto/phone-otp.dto';
import { VerifyEmailDto, VerifyEmailSchema } from './dto/verify-email.dto';
import { AvatarUploadDto, AvatarUploadSchema, DeleteAccountDto, DeleteAccountSchema, DeviceTokenDto, DeviceTokenSchema, LogoutDto, LogoutSchema } from './dto/misc.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ─── Public Routes ───────────────────────────────────────────────────────────

  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new user' })
  @ApiResponse({ status: 201, description: 'User created. Verification email sent.' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 409, description: 'Email already in use' })
  @UsePipes(new ZodValidationPipe(SignupSchema))
  signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, description: 'Returns access_token, refresh_token, and user info' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Account suspended or deleted' })
  @UsePipes(new ZodValidationPipe(LoginSchema))
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh an access token using a refresh token' })
  @ApiResponse({ status: 200, description: 'New access and refresh tokens' })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token' })
  @UsePipes(new ZodValidationPipe(RefreshTokenSchema))
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a password reset email (anti-enumeration)' })
  @ApiResponse({ status: 200, description: 'Always returns success to prevent email enumeration' })
  @UsePipes(new ZodValidationPipe(ForgotPasswordSchema))
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using OTP access token from email link' })
  @ApiResponse({ status: 200, description: 'Password updated' })
  @ApiResponse({ status: 401, description: 'Invalid or expired token' })
  @UsePipes(new ZodValidationPipe(ResetPasswordSchema))
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email address via OTP token' })
  @ApiResponse({ status: 200, description: 'Email verified' })
  @UsePipes(new ZodValidationPipe(VerifyEmailSchema))
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  // ─── Authenticated Routes ────────────────────────────────────────────────────

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout current session (or all devices)' })
  @ApiResponse({ status: 200, description: 'Logged out' })
  @UsePipes(new ZodValidationPipe(LogoutSchema))
  logout(
    @CurrentUser() user: AuthUser,
    @Headers('authorization') authHeader: string,
    @Body() dto: LogoutDto,
  ) {
    const token = authHeader?.replace('Bearer ', '');
    return this.authService.logout(user.id, token, dto.all_devices ?? false);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  @ApiResponse({ status: 200, description: 'Full profile object' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getMe(@CurrentUser() user: AuthUser) {
    return this.authService.getMe(user.id);
  }

  @Patch('me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update the authenticated user profile' })
  @ApiResponse({ status: 200, description: 'Updated profile' })
  @UsePipes(new ZodValidationPipe(UpdateProfileSchema))
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.authService.updateProfile(user.id, dto);
  }

  @Post('upload-avatar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a pre-signed URL to upload an avatar to storage' })
  @ApiResponse({ status: 200, description: 'Returns upload_url and cdn_url' })
  @UsePipes(new ZodValidationPipe(AvatarUploadSchema))
  uploadAvatar(@CurrentUser() user: AuthUser, @Body() dto: AvatarUploadDto) {
    return this.authService.getAvatarUploadUrl(user.id, dto);
  }

  @Post('phone/send-otp')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send a phone OTP for verification' })
  @ApiResponse({ status: 200, description: 'OTP sent' })
  @UsePipes(new ZodValidationPipe(SendPhoneOtpSchema))
  sendPhoneOtp(@Body() dto: SendPhoneOtpDto) {
    return this.authService.sendPhoneOtp(dto);
  }

  @Post('phone/verify-otp')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify phone number with OTP' })
  @ApiResponse({ status: 200, description: 'Phone verified' })
  @UsePipes(new ZodValidationPipe(VerifyPhoneOtpSchema))
  verifyPhoneOtp(@CurrentUser() user: AuthUser, @Body() dto: VerifyPhoneOtpDto) {
    return this.authService.verifyPhoneOtp(user.id, dto);
  }

  @Post('device-token')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register an FCM device token for push notifications' })
  @ApiResponse({ status: 200, description: 'Device token registered' })
  @UsePipes(new ZodValidationPipe(DeviceTokenSchema))
  registerDeviceToken(@CurrentUser() user: AuthUser, @Body() dto: DeviceTokenDto) {
    return this.authService.registerDeviceToken(user.id, dto);
  }

  @Delete('device-token')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove an FCM device token (e.g. on logout from a device)' })
  @ApiResponse({ status: 200, description: 'Device token removed' })
  removeDeviceToken(@CurrentUser() user: AuthUser, @Query('token') token: string) {
    return this.authService.removeDeviceToken(user.id, token);
  }

  @Delete('account')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Soft-delete account (recoverable within 30 days)' })
  @ApiResponse({ status: 200, description: 'Account scheduled for deletion' })
  @UsePipes(new ZodValidationPipe(DeleteAccountSchema))
  deleteAccount(@CurrentUser() user: AuthUser, @Body() dto: DeleteAccountDto) {
    return this.authService.deleteAccount(user.id, dto);
  }
}

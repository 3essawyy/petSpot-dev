import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Query,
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
  ApiQuery,
} from '@nestjs/swagger';

import { UsersService } from './users.service';
import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthUser } from '../common/types/auth.types';

import { UpdateProfileDto, UpdateProfileSchema } from './dto/update-profile.dto';
import { AvatarUploadDto, AvatarUploadSchema, DeleteAccountDto, DeleteAccountSchema, DeviceTokenDto, DeviceTokenSchema } from './dto/user-misc.dto';

import {
  UpdateProfileApiDto,
  AvatarUploadApiDto,
  DeviceTokenApiDto,
  DeleteAccountApiDto,
} from './swagger/users.swagger.dto';

import {
  MeResponseSchema,
  AvatarUploadResponseSchema,
  MessageResponseSchema,
  ValidationErrorSchema,
  UnauthorizedSchema,
} from './swagger/users.swagger.schemas';

@ApiTags('Users')
@Controller('users')
@UseGuards(AuthGuard)
@ApiBearerAuth('access-token')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // ─── Profile ─────────────────────────────────────────────────────────────────

  @Get('me')
  @ApiOperation({
    summary: "Get the authenticated user's profile",
    description: 'Returns the full profile record from the `profiles` table for the currently authenticated user.',
  })
  @ApiResponse({ status: 200, description: 'Full profile object', schema: MeResponseSchema })
  @ApiResponse({ status: 401, description: 'Unauthorized', schema: UnauthorizedSchema })
  @ApiResponse({ status: 404, description: 'Profile not found (edge case — profile row missing)' })
  getMe(@CurrentUser() user: AuthUser) {
    return this.usersService.getMe(user.id);
  }

  @Patch('me')
  @ApiOperation({
    summary: "Update the authenticated user's profile",
    description: 'Partially updates the profile. At least one field must be provided. All fields are optional.',
  })
  @ApiBody({ type: UpdateProfileApiDto })
  @ApiResponse({ status: 200, description: 'Updated profile', schema: MeResponseSchema })
  @ApiResponse({ status: 400, description: 'Validation error or no fields provided', schema: ValidationErrorSchema })
  @ApiResponse({ status: 401, description: 'Unauthorized', schema: UnauthorizedSchema })
  @UsePipes(new ZodValidationPipe(UpdateProfileSchema))
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  // ─── Avatar ───────────────────────────────────────────────────────────────────

  @Post('me/avatar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get a pre-signed URL to upload an avatar',
    description:
      'Returns a signed upload URL for Supabase Storage and the final CDN URL. ' +
      '**Workflow:** Call this → PUT the image binary to `upload_url` → call PATCH /users/me with `avatar_url` set to `cdn_url`.',
  })
  @ApiBody({ type: AvatarUploadApiDto })
  @ApiResponse({ status: 200, description: 'Signed upload URL + CDN URL', schema: AvatarUploadResponseSchema })
  @ApiResponse({ status: 400, description: 'Validation error', schema: ValidationErrorSchema })
  @ApiResponse({ status: 401, description: 'Unauthorized', schema: UnauthorizedSchema })
  @UsePipes(new ZodValidationPipe(AvatarUploadSchema))
  uploadAvatar(@CurrentUser() user: AuthUser, @Body() dto: AvatarUploadDto) {
    return this.usersService.getAvatarUploadUrl(user.id, dto);
  }

  // ─── Device Tokens ───────────────────────────────────────────────────────────

  @Post('me/device-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Register an FCM device token for push notifications',
    description:
      "Stores the Firebase Cloud Messaging device token in the user's profile. " +
      'Called by the mobile app after FCM registration. Upserts by token — safe to call on every app launch.',
  })
  @ApiBody({ type: DeviceTokenApiDto })
  @ApiResponse({
    status: 200,
    description: 'Device token registered',
    schema: MessageResponseSchema('Device token registered'),
  })
  @ApiResponse({ status: 401, description: 'Unauthorized', schema: UnauthorizedSchema })
  @UsePipes(new ZodValidationPipe(DeviceTokenSchema))
  registerDeviceToken(@CurrentUser() user: AuthUser, @Body() dto: DeviceTokenDto) {
    return this.usersService.registerDeviceToken(user.id, dto);
  }

  @Delete('me/device-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remove an FCM device token',
    description: 'Removes a specific FCM token from the profile. Call this when logging out from a specific device.',
  })
  @ApiQuery({ name: 'token', required: true, description: 'The FCM token to remove', example: 'fcm-token-string' })
  @ApiResponse({
    status: 200,
    description: 'Device token removed',
    schema: MessageResponseSchema('Device token removed'),
  })
  @ApiResponse({ status: 401, description: 'Unauthorized', schema: UnauthorizedSchema })
  removeDeviceToken(@CurrentUser() user: AuthUser, @Query('token') token: string) {
    return this.usersService.removeDeviceToken(user.id, token);
  }

  // ─── Account Lifecycle ───────────────────────────────────────────────────────

  @Delete('me/account')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Soft-delete account (recoverable within 30 days)',
    description:
      'Sets `is_active = false` and `deleted_at = now()` on the profile. ' +
      'The account is not immediately purged — there is a 30-day recovery window. ' +
      '**This action cannot be undone after 30 days.**',
  })
  @ApiBody({ type: DeleteAccountApiDto })
  @ApiResponse({
    status: 200,
    description: 'Account scheduled for deletion',
    schema: MessageResponseSchema('Account scheduled for deletion. You have 30 days to recover.'),
  })
  @ApiResponse({ status: 400, description: 'Missing or invalid confirm field', schema: ValidationErrorSchema })
  @ApiResponse({ status: 401, description: 'Unauthorized', schema: UnauthorizedSchema })
  @UsePipes(new ZodValidationPipe(DeleteAccountSchema))
  deleteAccount(@CurrentUser() user: AuthUser, @Body() dto: DeleteAccountDto) {
    return this.usersService.deleteAccount(user.id, dto);
  }
}

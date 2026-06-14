import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { AvatarUploadDto, DeleteAccountDto, DeviceTokenDto } from './dto/user-misc.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly configService: ConfigService,
  ) {}

  // ─────────────────────────────────────────────────────────────────────────────
  // GET /users/me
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
  // PATCH /users/me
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
  // POST /users/me/avatar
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
  // DELETE /users/me/account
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
  // POST /users/me/device-token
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
  // DELETE /users/me/device-token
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

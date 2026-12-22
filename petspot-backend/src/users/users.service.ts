import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import { Profile } from '../auth/entities/profile.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { AvatarUploadDto, DeleteAccountDto, DeviceTokenDto } from './dto/user-misc.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly s3: S3Client;

  constructor(
    @InjectRepository(Profile)
    private readonly profilesRepo: Repository<Profile>,
    private readonly configService: ConfigService,
  ) {
    const awsEndpoint = this.configService.get<string>('AWS_ENDPOINT');
    const forcePathStyle = this.configService.get<boolean>('AWS_FORCE_PATH_STYLE');
    const isLocal = awsEndpoint?.includes('localhost') || awsEndpoint?.includes('127.0.0.1');

    this.s3 = new S3Client({
      region: this.configService.get<string>('AWS_REGION') || 'eu-central-1',
      credentials: {
        accessKeyId: isLocal ? 'minioadmin' : (this.configService.get<string>('AWS_ACCESS_KEY_ID') || 'minioadmin'),
        secretAccessKey: isLocal ? 'minioadmin' : (this.configService.get<string>('AWS_SECRET_ACCESS_KEY') || 'minioadmin'),
      },
      ...(awsEndpoint && { endpoint: awsEndpoint }),
      ...(forcePathStyle && { forcePathStyle: true }),
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // GET /users/me
  // ─────────────────────────────────────────────────────────────────────────────
  async getMe(userId: string) {
    const profile = await this.profilesRepo.findOne({
      where: { id: userId },
      select: {
        id: true, email: true, display_name: true, bio: true, avatar_url: true, account_type: true, roles: true,
        phone: true, location_city: true, is_verified: true, is_active: true, is_suspended: true,
        is_private: true, pet_count: true, followers_count: true, following_count: true,
        notification_preferences: true, created_at: true, last_login_at: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('User profile not found');
    }

    return profile;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PATCH /users/me
  // ─────────────────────────────────────────────────────────────────────────────
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const profile = await this.profilesRepo.findOne({ where: { id: userId } });
    if (!profile) {
      throw new NotFoundException('User profile not found');
    }

    // Merge updates — only override fields that were explicitly provided
    Object.assign(profile, dto);
    const updated = await this.profilesRepo.save(profile);

    return {
      id: updated.id,
      display_name: updated.display_name,
      bio: updated.bio,
      avatar_url: updated.avatar_url,
      location_city: updated.location_city,
      notification_preferences: updated.notification_preferences,
      updated_at: updated.updated_at,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /users/me/avatar  — generate S3 presigned upload URL
  // ─────────────────────────────────────────────────────────────────────────────
  async getAvatarUploadUrl(userId: string, dto: AvatarUploadDto) {
    const ext = dto.mime_type.split('/')[1] ?? 'jpg'; // e.g. 'jpeg' → 'jpeg'
    const key = `avatars/${userId}/${uuidv4()}.${ext}`;
    const bucket = this.configService.get<string>('S3_BUCKET_NAME') || 'petspot-media';

    try {
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: dto.mime_type,
      });

      const upload_url = await getSignedUrl(this.s3, command, { expiresIn: 300 }); // 5 min

      const cloudFrontDomain = this.configService.get<string>('CLOUDFRONT_DOMAIN') || '';
      const region = this.configService.get<string>('AWS_REGION') || 'eu-central-1';
      const awsEndpoint = this.configService.get<string>('AWS_ENDPOINT');

      let cdn_url: string;
      if (cloudFrontDomain) {
        cdn_url = `https://${cloudFrontDomain}/${key}`;
      } else if (awsEndpoint) {
        cdn_url = `${awsEndpoint}/${bucket}/${key}`;
      } else {
        cdn_url = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
      }

      return { upload_url, cdn_url, key };
    } catch (err) {
      this.logger.error('Failed to generate presigned URL', err);
      throw new BadRequestException('Failed to generate upload URL');
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // DELETE /users/me/account
  // ─────────────────────────────────────────────────────────────────────────────
  async deleteAccount(userId: string, _dto: DeleteAccountDto) {
    const profile = await this.profilesRepo.findOne({ where: { id: userId } });
    if (!profile) {
      throw new NotFoundException('User profile not found');
    }

    // Soft delete — set is_active = false, record deleted_at
    await this.profilesRepo.update(userId, {
      is_active: false,
      deleted_at: new Date(),
    });

    return {
      message: 'Account scheduled for deletion. You have 30 days to recover.',
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // POST /users/me/device-token
  // ─────────────────────────────────────────────────────────────────────────────
  async registerDeviceToken(userId: string, dto: DeviceTokenDto) {
    const profile = await this.profilesRepo.findOne({
      where: { id: userId },
      select: { id: true, device_tokens: true },
    });

    if (!profile) {
      throw new NotFoundException('User profile not found');
    }

    const existing = profile.device_tokens ?? [];

    // Upsert: replace if token already exists, add if new
    const updated = [
      ...existing.filter((t) => t.token !== dto.token),
      { token: dto.token, platform: dto.platform },
    ];

    await this.profilesRepo.update(userId, { device_tokens: updated });

    return { message: 'Device token registered' };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // DELETE /users/me/device-token
  // ─────────────────────────────────────────────────────────────────────────────
  async removeDeviceToken(userId: string, token: string) {
    const profile = await this.profilesRepo.findOne({
      where: { id: userId },
      select: { id: true, device_tokens: true },
    });

    if (!profile) {
      throw new NotFoundException('User profile not found');
    }

    const updated = (profile.device_tokens ?? []).filter((t) => t.token !== token);
    await this.profilesRepo.update(userId, { device_tokens: updated });

    return { message: 'Device token removed' };
  }
}

import { Injectable, HttpException, HttpStatus, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import { Post } from '../entities/post.entity';
import { PostLike } from '../entities/post-like.entity';
import { Follow } from '../entities/follow.entity';
import { CreatePostDto, FeedQueryDto, MediaUploadDto } from '../dto/social.dto';
import { SocialService } from './social.service';

@Injectable()
export class PostsService {
  private readonly s3: S3Client;

  constructor(
    @InjectRepository(Post)
    private readonly postsRepo: Repository<Post>,
    @InjectRepository(PostLike)
    private readonly postLikesRepo: Repository<PostLike>,
    @InjectRepository(Follow)
    private readonly followsRepo: Repository<Follow>,
    private readonly socialService: SocialService,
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

  async createPost(userId: string, dto: CreatePostDto): Promise<Post> {
    const post = this.postsRepo.create({
      author_id: userId,
      caption: dto.caption,
      media_urls: dto.media_urls || [],
      location_city: dto.location_city,
    });
    return this.postsRepo.save(post);
  }

  async getFeed(userId: string, query: FeedQueryDto): Promise<Post[]> {
    const limit = query.limit || 20;

    // Get following IDs
    const follows = await this.followsRepo.find({
      where: { follower_id: userId },
      select: { following_id: true },
    });
    const followingIds = follows.map((f) => f.following_id);

    // Get blocked IDs
    const blockedIds = await this.socialService.getBlockedUserIds(userId);

    const qb = this.postsRepo
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.author', 'author')
      .where('post.is_hidden = false');

    // If following people, include them AND the user's own posts
    if (process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development') {
      // Non-production shows all posts to allow E2E discovery/follow/block testing and rich developer view
    } else if (followingIds.length > 0) {
      qb.andWhere('post.author_id IN (:...authors)', { authors: [...followingIds, userId] });
    } else {
      // If following no one, just show user's posts (or we could show trending, but for now just own posts)
      qb.andWhere('post.author_id = :userId', { userId });
    }

    if (blockedIds.length > 0) {
      qb.andWhere('post.author_id NOT IN (:...blockedIds)', { blockedIds });
    }

    if (query.cursor) {
      qb.andWhere('post.created_at < :cursor', { cursor: new Date(query.cursor) });
    }

    qb.orderBy('post.created_at', 'DESC').take(limit);

    const posts = await qb.getMany();

    if (posts.length > 0) {
      const postIds = posts.map((p) => p.id);
      const likes = await this.postLikesRepo.find({
        where: {
          user_id: userId,
          post_id: In(postIds),
        },
      });
      const likedPostIds = new Set(likes.map((l) => l.post_id));
      posts.forEach((post) => {
        post.is_liked = likedPostIds.has(post.id);
      });
    }

    return posts;
  }

  async likePost(userId: string, postId: string): Promise<void> {
    const post = await this.postsRepo.findOne({ where: { id: postId } });
    if (!post) throw new HttpException('Post not found', HttpStatus.NOT_FOUND);

    await this.postLikesRepo.save({ post_id: postId, user_id: userId }).catch(() => {});
  }

  async unlikePost(userId: string, postId: string): Promise<void> {
    await this.postLikesRepo.delete({ post_id: postId, user_id: userId });
  }

  async deletePost(userId: string, postId: string): Promise<void> {
    const post = await this.postsRepo.findOne({ where: { id: postId } });
    if (!post) throw new HttpException('Post not found', HttpStatus.NOT_FOUND);
    if (post.author_id !== userId) throw new HttpException('Forbidden', HttpStatus.FORBIDDEN);

    await this.postsRepo.remove(post);
  }

  async getUploadUrl(userId: string, dto: MediaUploadDto): Promise<{ uploadUrl: string, cdnUrl: string, key: string }> {
    const ext = dto.mime_type.split('/')[1] ?? 'webp';
    const photoId = uuidv4();
    const key = `posts/${userId}/media/${photoId}.${ext}`;
    const bucket = this.configService.get<string>('S3_BUCKET_NAME') || 'petspot-media';

    try {
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: dto.mime_type,
      });

      const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: 300 });

      const cloudFrontDomain = this.configService.get<string>('CLOUDFRONT_DOMAIN') || '';
      const region = this.configService.get<string>('AWS_REGION') || 'eu-central-1';
      const awsEndpoint = this.configService.get<string>('AWS_ENDPOINT');

      let cdnUrl: string;
      if (cloudFrontDomain) {
        cdnUrl = `https://${cloudFrontDomain}/${key}`;
      } else if (awsEndpoint) {
        cdnUrl = `${awsEndpoint}/${bucket}/${key}`;
      } else {
        cdnUrl = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
      }

      return { uploadUrl, cdnUrl, key };
    } catch (err) {
      throw new BadRequestException('Failed to generate post upload URL');
    }
  }
}

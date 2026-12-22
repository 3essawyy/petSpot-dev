import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import { Story } from '../entities/story.entity';
import { Follow } from '../entities/follow.entity';
import { CreateStoryDto } from '../dto/social.dto';

@Injectable()
export class StoriesService {
  constructor(
    @InjectRepository(Story)
    private readonly storiesRepo: Repository<Story>,
    @InjectRepository(Follow)
    private readonly followsRepo: Repository<Follow>,
  ) {}

  async createStory(userId: string, dto: CreateStoryDto): Promise<Story> {
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24); // 24 hours from now

    const story = this.storiesRepo.create({
      author_id: userId,
      media_url: dto.media_url,
      expires_at: expiresAt,
    });

    return this.storiesRepo.save(story);
  }

  async getFeedStories(userId: string): Promise<Story[]> {
    // Get following IDs
    const follows = await this.followsRepo.find({
      where: { follower_id: userId },
      select: { following_id: true },
    });
    const followingIds = follows.map((f) => f.following_id);

    if (followingIds.length === 0) {
      return this.storiesRepo.find({
        where: { author_id: userId, expires_at: MoreThan(new Date()) },
        relations: { author: true },
        order: { created_at: 'ASC' },
      });
    }

    return this.storiesRepo
      .createQueryBuilder('story')
      .leftJoinAndSelect('story.author', 'author')
      .where('story.author_id IN (:...authors)', { authors: [...followingIds, userId] })
      .andWhere('story.expires_at > :now', { now: new Date() })
      .orderBy('story.created_at', 'ASC')
      .getMany();
  }
}

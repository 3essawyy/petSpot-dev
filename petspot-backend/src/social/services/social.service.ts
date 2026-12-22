import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Follow } from '../entities/follow.entity';
import { Block } from '../entities/block.entity';

@Injectable()
export class SocialService {
  constructor(
    @InjectRepository(Follow)
    private readonly followsRepo: Repository<Follow>,
    @InjectRepository(Block)
    private readonly blocksRepo: Repository<Block>,
  ) {}

  async followUser(followerId: string, followingId: string): Promise<void> {
    if (followerId === followingId) {
      throw new HttpException('You cannot follow yourself', HttpStatus.BAD_REQUEST);
    }

    const isBlocked = await this.blocksRepo.findOne({
      where: [
        { blocker_id: followerId, blocked_id: followingId },
        { blocker_id: followingId, blocked_id: followerId },
      ],
    });

    if (isBlocked) {
      throw new HttpException('Action not allowed', HttpStatus.FORBIDDEN);
    }

    await this.followsRepo.save({ follower_id: followerId, following_id: followingId }).catch(() => {
      // Ignore unique constraint violation (already following)
    });
  }

  async unfollowUser(followerId: string, followingId: string): Promise<void> {
    await this.followsRepo.delete({ follower_id: followerId, following_id: followingId });
  }

  async blockUser(blockerId: string, blockedId: string): Promise<void> {
    if (blockerId === blockedId) {
      throw new HttpException('You cannot block yourself', HttpStatus.BAD_REQUEST);
    }

    // Insert block
    await this.blocksRepo.save({ blocker_id: blockerId, blocked_id: blockedId }).catch(() => {});

    // Remove any existing mutual follows
    await this.followsRepo.delete({ follower_id: blockerId, following_id: blockedId });
    await this.followsRepo.delete({ follower_id: blockedId, following_id: blockerId });
  }

  async unblockUser(blockerId: string, blockedId: string): Promise<void> {
    await this.blocksRepo.delete({ blocker_id: blockerId, blocked_id: blockedId });
  }

  async getBlockedUserIds(userId: string): Promise<string[]> {
    const blocks = await this.blocksRepo.find({
      where: [
        { blocker_id: userId },
        { blocked_id: userId }
      ],
    });

    return blocks.map((b) => (b.blocker_id === userId ? b.blocked_id : b.blocker_id));
  }
}

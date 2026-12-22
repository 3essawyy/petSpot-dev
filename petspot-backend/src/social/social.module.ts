import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SocialController } from './social.controller';
import { PostsService } from './services/posts.service';
import { CommentsService } from './services/comments.service';
import { SocialService } from './services/social.service';
import { StoriesService } from './services/stories.service';

import { Post } from './entities/post.entity';
import { Comment } from './entities/comment.entity';
import { PostLike } from './entities/post-like.entity';
import { Follow } from './entities/follow.entity';
import { Block } from './entities/block.entity';
import { Story } from './entities/story.entity';
import { Profile } from '../auth/entities/profile.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Post,
      Comment,
      PostLike,
      Follow,
      Block,
      Story,
      Profile, // Needed for auth guard profile lookups if not global, or if we need it in services
    ]),
  ],
  controllers: [SocialController],
  providers: [PostsService, CommentsService, SocialService, StoriesService],
  exports: [PostsService, SocialService],
})
export class SocialModule {}

import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UsePipes,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiBody } from '@nestjs/swagger';

import { PostsService } from './services/posts.service';
import { CommentsService } from './services/comments.service';
import { SocialService } from './services/social.service';
import { StoriesService } from './services/stories.service';

import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthUser } from '../common/types/auth.types';

import {
  CreatePostDto,
  CreatePostSchema,
  FeedQueryDto,
  FeedQuerySchema,
  CreateCommentDto,
  CreateCommentSchema,
  CreateStoryDto,
  CreateStorySchema,
  MediaUploadDto,
  MediaUploadSchema,
} from './dto/social.dto';

import { CreatePostApiDto, CreateCommentApiDto, CreateStoryApiDto, MediaUploadApiDto } from './swagger/social.swagger.dto';

@ApiTags('Social')
@Controller('social')
@UseGuards(AuthGuard)
@ApiBearerAuth('access-token')
export class SocialController {
  constructor(
    private readonly postsService: PostsService,
    private readonly commentsService: CommentsService,
    private readonly socialService: SocialService,
    private readonly storiesService: StoriesService,
  ) {}

  // ─── Feed ───────────────────────────────────────────────────────────────────

  @Get('feed')
  @ApiOperation({ summary: 'Get chronologically ordered social feed' })
  @ApiResponse({ status: 200, description: 'List of feed posts' })
  @UsePipes(new ZodValidationPipe(FeedQuerySchema))
  getFeed(@CurrentUser() user: AuthUser, @Query() query: FeedQueryDto) {
    return this.postsService.getFeed(user.id, query);
  }

  // ─── Posts ──────────────────────────────────────────────────────────────────

  @Post('posts/upload-url')
  @ApiOperation({ summary: 'Get a presigned S3 URL to upload media for a post' })
  @ApiBody({ type: MediaUploadApiDto })
  @UsePipes(new ZodValidationPipe(MediaUploadSchema))
  getPostUploadUrl(@CurrentUser() user: AuthUser, @Body() dto: MediaUploadDto) {
    return this.postsService.getUploadUrl(user.id, dto);
  }

  @Post('posts')
  @ApiOperation({ summary: 'Create a new post' })
  @ApiBody({ type: CreatePostApiDto })
  @UsePipes(new ZodValidationPipe(CreatePostSchema))
  createPost(@CurrentUser() user: AuthUser, @Body() dto: CreatePostDto) {
    return this.postsService.createPost(user.id, dto);
  }

  @Delete('posts/:postId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a post' })
  deletePost(@CurrentUser() user: AuthUser, @Param('postId') postId: string) {
    return this.postsService.deletePost(user.id, postId);
  }

  @Post('posts/:postId/like')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Like a post' })
  likePost(@CurrentUser() user: AuthUser, @Param('postId') postId: string) {
    return this.postsService.likePost(user.id, postId);
  }

  @Delete('posts/:postId/like')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unlike a post' })
  unlikePost(@CurrentUser() user: AuthUser, @Param('postId') postId: string) {
    return this.postsService.unlikePost(user.id, postId);
  }

  // ─── Comments ───────────────────────────────────────────────────────────────

  @Get('posts/:postId/comments')
  @ApiOperation({ summary: 'Get comments for a post' })
  getComments(@Param('postId') postId: string) {
    return this.commentsService.getComments(postId);
  }

  @Post('posts/:postId/comments')
  @ApiOperation({ summary: 'Add a comment to a post' })
  @ApiBody({ type: CreateCommentApiDto })
  createComment(
    @CurrentUser() user: AuthUser,
    @Param('postId') postId: string,
    @Body(new ZodValidationPipe(CreateCommentSchema)) dto: CreateCommentDto
  ) {
    return this.commentsService.createComment(user.id, postId, dto);
  }

  @Delete('comments/:commentId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a comment' })
  deleteComment(@CurrentUser() user: AuthUser, @Param('commentId') commentId: string) {
    return this.commentsService.deleteComment(user.id, commentId);
  }

  // ─── Stories ────────────────────────────────────────────────────────────────

  @Get('stories')
  @ApiOperation({ summary: 'Get active stories from followed users' })
  getStories(@CurrentUser() user: AuthUser) {
    return this.storiesService.getFeedStories(user.id);
  }

  @Post('stories')
  @ApiOperation({ summary: 'Create a new story' })
  @ApiBody({ type: CreateStoryApiDto })
  @UsePipes(new ZodValidationPipe(CreateStorySchema))
  createStory(@CurrentUser() user: AuthUser, @Body() dto: CreateStoryDto) {
    return this.storiesService.createStory(user.id, dto);
  }

  // ─── Social Graph (Follow/Block) ─────────────────────────────────────────────

  @Post('follow/:userId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Follow a user' })
  followUser(@CurrentUser() user: AuthUser, @Param('userId') followingId: string) {
    return this.socialService.followUser(user.id, followingId);
  }

  @Delete('follow/:userId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unfollow a user' })
  unfollowUser(@CurrentUser() user: AuthUser, @Param('userId') followingId: string) {
    return this.socialService.unfollowUser(user.id, followingId);
  }

  @Post('block/:userId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Block a user' })
  blockUser(@CurrentUser() user: AuthUser, @Param('userId') blockedId: string) {
    return this.socialService.blockUser(user.id, blockedId);
  }

  @Delete('block/:userId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unblock a user' })
  unblockUser(@CurrentUser() user: AuthUser, @Param('userId') blockedId: string) {
    return this.socialService.unblockUser(user.id, blockedId);
  }
}

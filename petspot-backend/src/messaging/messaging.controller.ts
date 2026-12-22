import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, UsePipes } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiParam, ApiBody } from '@nestjs/swagger';
import { MessagingService } from './services/messaging.service';
import { CreateThreadDto, CreateThreadSchema, CreateThreadDtoSwagger } from './dto/create-thread.dto';
import { SendMessageDto, SendMessageSchema, SendMessageDtoSwagger } from './dto/send-message.dto';
import { GetMessagesDto, GetMessagesSchema } from './dto/get-messages.dto';
import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthUser } from '../common/types/auth.types';

@ApiTags('Messaging')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('messaging')
export class MessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  @Post('threads')
  @UsePipes(new ZodValidationPipe(CreateThreadSchema))
  @ApiOperation({ summary: 'Create or retrieve a direct chat thread' })
  @ApiBody({ type: CreateThreadDtoSwagger })
  @ApiResponse({ status: 201, description: 'Thread created or existing thread returned' })
  createThread(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateThreadDto,
  ) {
    return this.messagingService.createOrGetThread(user.id, dto);
  }

  @Get('threads')
  @ApiOperation({ summary: 'Get all chat threads for the logged-in user' })
  @ApiResponse({ status: 200, description: 'List of chat threads' })
  getUserThreads(@CurrentUser() user: AuthUser) {
    return this.messagingService.getUserThreads(user.id);
  }

  @Post('messages')
  @UsePipes(new ZodValidationPipe(SendMessageSchema))
  @ApiOperation({ summary: 'Send a message' })
  @ApiBody({ type: SendMessageDtoSwagger })
  @ApiResponse({ status: 201, description: 'Message sent successfully' })
  sendMessage(
    @CurrentUser() user: AuthUser,
    @Body() dto: SendMessageDto,
  ) {
    return this.messagingService.sendMessage(user.id, dto);
  }

  @Get('threads/:threadId/messages')
  @ApiOperation({ summary: 'Get message history for a thread' })
  @ApiParam({ name: 'threadId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Paginated list of messages' })
  getMessages(
    @CurrentUser() user: AuthUser,
    @Param('threadId') threadId: string,
    @Query(new ZodValidationPipe(GetMessagesSchema)) query: GetMessagesDto,
  ) {
    return this.messagingService.getThreadMessages(user.id, threadId, query.limit, query.offset);
  }

  @Patch('threads/:threadId/read')
  @ApiOperation({ summary: 'Mark thread as read' })
  @ApiParam({ name: 'threadId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Thread marked as read' })
  markAsRead(
    @CurrentUser() user: AuthUser,
    @Param('threadId') threadId: string,
  ) {
    return this.messagingService.markThreadAsRead(user.id, threadId);
  }
}

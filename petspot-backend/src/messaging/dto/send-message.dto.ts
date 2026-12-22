import { z } from 'zod';
import { ApiProperty } from '@nestjs/swagger';
import { MessageType } from '../entities/message.entity';

export const SendMessageSchema = z.object({
  thread_id: z.string().uuid(),
  content: z.string().min(1).max(2000),
  type: z.nativeEnum(MessageType).optional(),
  media_url: z.string().url().optional(),
}).strict();

export type SendMessageDto = z.infer<typeof SendMessageSchema>;

export class SendMessageDtoSwagger {
  @ApiProperty({ description: 'ID of the target chat thread', example: '123e4567-e89b-12d3-a456-426614174000' })
  thread_id: string;

  @ApiProperty({ description: 'Message text content', example: 'Hey! Is Milo available for a playdate this Saturday?' })
  content: string;

  @ApiProperty({ enum: MessageType, example: MessageType.TEXT, description: 'Type of message', required: false })
  type?: MessageType;

  @ApiProperty({ description: 'Optional media attachment URL', example: 'https://minio.petspot.app/messaging/photo.webp', required: false })
  media_url?: string;
}

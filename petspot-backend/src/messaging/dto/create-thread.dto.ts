import { z } from 'zod';
import { ApiProperty } from '@nestjs/swagger';
import { ThreadContextType } from '../entities/thread.entity';

export const CreateThreadSchema = z.object({
  recipient_user_id: z.string().uuid(),
  context_type: z.nativeEnum(ThreadContextType).optional(),
  context_id: z.string().uuid().optional(),
}).strict();

export type CreateThreadDto = z.infer<typeof CreateThreadSchema>;

export class CreateThreadDtoSwagger {
  @ApiProperty({ description: 'ID of the recipient profile', example: '123e4567-e89b-12d3-a456-426614174000' })
  recipient_user_id: string;

  @ApiProperty({ enum: ThreadContextType, example: ThreadContextType.MATCH, description: 'Thread origin context', required: false })
  context_type?: ThreadContextType;

  @ApiProperty({ description: 'Context reference ID (e.g. match ID or booking ID)', example: '123e4567-e89b-12d3-a456-426614174001', required: false })
  context_id?: string;
}

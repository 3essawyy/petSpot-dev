import { z } from 'zod';
import { ApiProperty } from '@nestjs/swagger';

export const GetMessagesSchema = z.object({
  limit: z.preprocess((val) => (val ? Number(val) : 50), z.number().min(1).max(100)).optional().default(50),
  offset: z.preprocess((val) => (val ? Number(val) : 0), z.number().min(0)).optional().default(0),
});

export type GetMessagesDto = z.infer<typeof GetMessagesSchema>;

export class GetMessagesDtoSwagger {
  @ApiProperty({ description: 'Number of messages to retrieve', example: 50, required: false })
  limit?: number;

  @ApiProperty({ description: 'Pagination offset', example: 0, required: false })
  offset?: number;
}

import { z } from 'zod';
import { ApiProperty } from '@nestjs/swagger';
import { SwipeDirection } from '../entities/swipe.entity';
import { MatchType } from '../entities/match.entity';

export const SwipeSchema = z.object({
  swiper_pet_id: z.string().uuid(),
  swiped_pet_id: z.string().uuid(),
  direction: z.nativeEnum(SwipeDirection),
  match_type: z.nativeEnum(MatchType).optional(),
}).strict();

export type SwipeDto = z.infer<typeof SwipeSchema>;

export class SwipeDtoSwagger {
  @ApiProperty({ description: 'ID of the pet performing the swipe', example: '123e4567-e89b-12d3-a456-426614174000' })
  swiper_pet_id: string;

  @ApiProperty({ description: 'ID of the pet being swiped on', example: '123e4567-e89b-12d3-a456-426614174001' })
  swiped_pet_id: string;

  @ApiProperty({ enum: SwipeDirection, example: SwipeDirection.LIKE, description: 'Swipe direction (like or pass)' })
  direction: SwipeDirection;

  @ApiProperty({ enum: MatchType, example: MatchType.PLAYDATE, description: 'Match type intention (playdate or breeding)', required: false })
  match_type?: MatchType;
}

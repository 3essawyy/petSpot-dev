import { z } from 'zod';
import { ApiProperty } from '@nestjs/swagger';

export const ProposePlaydateSchema = z.object({
  match_id: z.string().uuid(),
  proposed_by_pet_id: z.string().uuid(),
  location_name: z.string().min(2).max(255),
  location_coords: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }).optional(),
  scheduled_at: z.string().datetime(),
}).strict();

export type ProposePlaydateDto = z.infer<typeof ProposePlaydateSchema>;

export class ProposePlaydateDtoSwagger {
  @ApiProperty({ description: 'ID of the active match', example: '123e4567-e89b-12d3-a456-426614174000' })
  match_id: string;

  @ApiProperty({ description: 'ID of the proposing pet', example: '123e4567-e89b-12d3-a456-426614174001' })
  proposed_by_pet_id: string;

  @ApiProperty({ description: 'Venue or location name', example: 'Al-Azhar Park, Cairo' })
  location_name: string;

  @ApiProperty({ description: 'Location coordinates', example: { lat: 30.0444, lng: 31.2357 }, required: false })
  location_coords?: { lat: number; lng: number };

  @ApiProperty({ description: 'Scheduled date and time in ISO format', example: '2026-08-01T15:00:00.000Z' })
  scheduled_at: string;
}

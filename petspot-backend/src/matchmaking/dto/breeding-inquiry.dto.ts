import { z } from 'zod';
import { ApiProperty } from '@nestjs/swagger';

export const BreedingInquirySchema = z.object({
  match_id: z.string().uuid(),
  proposer_pet_id: z.string().uuid(),
  target_pet_id: z.string().uuid(),
  message: z.string().min(5).max(1000),
  health_cert_url: z.string().url().optional(),
}).strict();

export type BreedingInquiryDto = z.infer<typeof BreedingInquirySchema>;

export class BreedingInquiryDtoSwagger {
  @ApiProperty({ description: 'ID of the active breeding match', example: '123e4567-e89b-12d3-a456-426614174000' })
  match_id: string;

  @ApiProperty({ description: 'ID of the proposing pet', example: '123e4567-e89b-12d3-a456-426614174001' })
  proposer_pet_id: string;

  @ApiProperty({ description: 'ID of the target pet', example: '123e4567-e89b-12d3-a456-426614174002' })
  target_pet_id: string;

  @ApiProperty({ description: 'Breeding proposal message', example: 'Hello! I would love to discuss breeding details.' })
  message: string;

  @ApiProperty({ description: 'Health certificate document URL', example: 'https://minio.petspot.app/pets/cert.pdf', required: false })
  health_cert_url?: string;
}

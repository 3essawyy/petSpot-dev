import { z } from 'zod';
import { PetSpecies } from '../entities/breed.entity';
import { PetGender, ActivityStatus, ProfileVisibility } from '../entities/pet.entity';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const CreatePetSchema = z.object({
  name: z.string().min(1).max(100),
  species: z.nativeEnum(PetSpecies),
  breed_ids: z.array(z.string().uuid()).optional().default([]),
  age: z.number().min(0).max(100).optional(),
  gender: z.nativeEnum(PetGender),
  weight: z.number().min(0).max(200).optional(),
  neutered: z.boolean().optional().default(false),
  bio: z.string().max(1000).optional(),
  personality_tags: z.array(z.string()).max(20).optional().default([]),
  activity_status: z.nativeEnum(ActivityStatus).optional().default(ActivityStatus.ACTIVE),
  visibility: z.nativeEnum(ProfileVisibility).optional().default(ProfileVisibility.PUBLIC),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180)
  }).optional()
});

export type CreatePetDto = z.infer<typeof CreatePetSchema>;

export class CreatePetDtoSwagger {
  @ApiProperty({ example: 'Rex' })
  name: string;

  @ApiProperty({ enum: PetSpecies })
  species: PetSpecies;

  @ApiPropertyOptional({ type: [String] })
  breed_ids?: string[];

  @ApiPropertyOptional({ example: 3.5 })
  age?: number;

  @ApiProperty({ enum: PetGender })
  gender: PetGender;

  @ApiPropertyOptional({ example: 12.5 })
  weight?: number;

  @ApiPropertyOptional({ example: true })
  neutered?: boolean;

  @ApiPropertyOptional({ example: 'A very good boy' })
  bio?: string;

  @ApiPropertyOptional({ type: [String], example: ['playful', 'friendly'] })
  personality_tags?: string[];

  @ApiPropertyOptional({ enum: ActivityStatus })
  activity_status?: ActivityStatus;

  @ApiPropertyOptional({ enum: ProfileVisibility })
  visibility?: ProfileVisibility;

  @ApiPropertyOptional({ example: { lat: 30.0444, lng: 31.2357 } })
  location?: { lat: number; lng: number };
}

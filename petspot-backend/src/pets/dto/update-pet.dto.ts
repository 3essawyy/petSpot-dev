import { z } from 'zod';
import { PetSpecies } from '../entities/breed.entity';
import { PetGender, ActivityStatus, ProfileVisibility } from '../entities/pet.entity';
import { ApiPropertyOptional } from '@nestjs/swagger';

export const UpdatePetSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  species: z.nativeEnum(PetSpecies).optional(),
  breed_ids: z.array(z.string().uuid()).optional(),
  age: z.number().min(0).max(100).optional(),
  gender: z.nativeEnum(PetGender).optional(),
  weight: z.number().min(0).max(200).optional(),
  neutered: z.boolean().optional(),
  bio: z.string().max(1000).optional(),
  personality_tags: z.array(z.string()).max(20).optional(),
  activity_status: z.nativeEnum(ActivityStatus).optional(),
  visibility: z.nativeEnum(ProfileVisibility).optional(),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180)
  }).optional()
});

export type UpdatePetDto = z.infer<typeof UpdatePetSchema>;

export class UpdatePetDtoSwagger {
  @ApiPropertyOptional({ example: 'Rex' })
  name?: string;

  @ApiPropertyOptional({ enum: PetSpecies })
  species?: PetSpecies;

  @ApiPropertyOptional({ type: [String] })
  breed_ids?: string[];

  @ApiPropertyOptional({ example: 3.5 })
  age?: number;

  @ApiPropertyOptional({ enum: PetGender })
  gender?: PetGender;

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

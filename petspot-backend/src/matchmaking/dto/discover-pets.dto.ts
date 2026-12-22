import { z } from 'zod';
import { ApiProperty } from '@nestjs/swagger';
import { PetSpecies } from '../../pets/entities/breed.entity';
import { PetGender } from '../../pets/entities/pet.entity';
import { MatchType } from '../entities/match.entity';

export const DiscoverPetsSchema = z.object({
  pet_id: z.string().uuid(),
  radius_km: z.preprocess((val) => (val ? Number(val) : 20), z.number().min(1).max(500)).optional().default(20),
  species: z.nativeEnum(PetSpecies).optional(),
  gender: z.nativeEnum(PetGender).optional(),
  match_type: z.nativeEnum(MatchType).optional(),
  limit: z.preprocess((val) => (val ? Number(val) : 20), z.number().min(1).max(100)).optional().default(20),
  offset: z.preprocess((val) => (val ? Number(val) : 0), z.number().min(0)).optional().default(0),
});

export type DiscoverPetsDto = z.infer<typeof DiscoverPetsSchema>;

export class DiscoverPetsDtoSwagger {
  @ApiProperty({ description: 'ID of the active pet discovering nearby pets', example: '123e4567-e89b-12d3-a456-426614174000' })
  pet_id: string;

  @ApiProperty({ description: 'Discovery radius in kilometers', example: 20, required: false })
  radius_km?: number;

  @ApiProperty({ enum: PetSpecies, example: PetSpecies.DOG, required: false })
  species?: PetSpecies;

  @ApiProperty({ enum: PetGender, example: PetGender.FEMALE, required: false })
  gender?: PetGender;

  @ApiProperty({ enum: MatchType, example: MatchType.PLAYDATE, required: false })
  match_type?: MatchType;

  @ApiProperty({ description: 'Number of results to return', example: 20, required: false })
  limit?: number;

  @ApiProperty({ description: 'Offset for pagination', example: 0, required: false })
  offset?: number;
}

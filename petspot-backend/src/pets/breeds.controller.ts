import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { BreedsService } from './breeds.service';
import { PetSpecies } from './entities/breed.entity';

@ApiTags('Breeds')
@Controller('breeds')
export class BreedsController {
  constructor(private readonly breedsService: BreedsService) {}

  @Get()
  @ApiOperation({ summary: 'Search breeds by species and name (fuzzy)' })
  @ApiQuery({ name: 'species', enum: PetSpecies })
  @ApiQuery({ name: 'q', required: false })
  @ApiResponse({ status: 200, description: 'List of matching breeds' })
  async searchBreeds(
    @Query('species') species: PetSpecies,
    @Query('q') q?: string,
  ) {
    return this.breedsService.searchBreeds(species, q || '');
  }
}

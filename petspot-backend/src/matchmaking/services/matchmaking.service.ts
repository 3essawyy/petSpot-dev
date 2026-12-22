import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Match, MatchStatus } from '../entities/match.entity';
import { Swipe } from '../entities/swipe.entity';
import { Pet } from '../../pets/entities/pet.entity';
import { DiscoverPetsDto } from '../dto/discover-pets.dto';
import { CompatibilityService } from './compatibility.service';

export interface DiscoverCard {
  pet: Pet;
  compatibility_score: number;
}

@Injectable()
export class MatchmakingService {
  constructor(
    @InjectRepository(Match)
    private readonly matchesRepo: Repository<Match>,
    @InjectRepository(Swipe)
    private readonly swipesRepo: Repository<Swipe>,
    @InjectRepository(Pet)
    private readonly petsRepo: Repository<Pet>,
    private readonly compatibilityService: CompatibilityService,
  ) {}

  async discoverNearbyPets(ownerId: string, dto: DiscoverPetsDto): Promise<DiscoverCard[]> {
    const swiperPet = await this.petsRepo.findOne({ where: { id: dto.pet_id } });
    if (!swiperPet) {
      throw new NotFoundException(`Pet with ID ${dto.pet_id} not found`);
    }

    if (swiperPet.owner_id !== ownerId) {
      throw new ForbiddenException('You can only discover pets for your own pet');
    }

    // Fetch swiped pet IDs to exclude from discover deck
    const existingSwipes = await this.swipesRepo.find({
      select: { swiped_pet_id: true },
      where: { swiper_pet_id: dto.pet_id },
    });
    const swipedPetIds = existingSwipes.map((s) => s.swiped_pet_id);
    swipedPetIds.push(dto.pet_id); // exclude self

    const query = this.petsRepo.createQueryBuilder('pet')
      .leftJoinAndSelect('pet.owner', 'owner')
      .where('pet.owner_id != :ownerId', { ownerId })
      .andWhere('pet.id NOT IN (:...swipedIds)', { swipedIds: swipedPetIds });

    if (dto.species) {
      query.andWhere('pet.species = :species', { species: dto.species });
    }

    if (dto.gender) {
      query.andWhere('pet.gender = :gender', { gender: dto.gender });
    }

    query.skip(dto.offset).take(dto.limit);

    const candidatePets = await query.getMany();

    return candidatePets.map((pet) => ({
      pet,
      compatibility_score: this.compatibilityService.calculateScore(swiperPet, pet),
    }));
  }

  async getMatches(ownerId: string, petId: string): Promise<Match[]> {
    const pet = await this.petsRepo.findOne({ where: { id: petId } });
    if (!pet) {
      throw new NotFoundException(`Pet with ID ${petId} not found`);
    }

    if (pet.owner_id !== ownerId) {
      throw new ForbiddenException('You do not have access to matches for this pet');
    }

    return this.matchesRepo.find({
      where: [
        { pet_a_id: petId, status: MatchStatus.ACTIVE },
        { pet_b_id: petId, status: MatchStatus.ACTIVE },
      ],
      relations: { pet_a: { owner: true }, pet_b: { owner: true } },
      order: { created_at: 'DESC' },
    });
  }

  async unmatch(ownerId: string, matchId: string): Promise<Match> {
    const match = await this.matchesRepo.findOne({
      where: { id: matchId },
      relations: { pet_a: true, pet_b: true },
    });

    if (!match) {
      throw new NotFoundException(`Match with ID ${matchId} not found`);
    }

    if (match.pet_a.owner_id !== ownerId && match.pet_b.owner_id !== ownerId) {
      throw new ForbiddenException('You do not have permission to unmatch this pair');
    }

    match.status = MatchStatus.UNMATCHED;
    return this.matchesRepo.save(match);
  }
}

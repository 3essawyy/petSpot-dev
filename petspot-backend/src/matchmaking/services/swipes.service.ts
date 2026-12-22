import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Swipe, SwipeDirection } from '../entities/swipe.entity';
import { Match, MatchStatus, MatchType } from '../entities/match.entity';
import { Pet } from '../../pets/entities/pet.entity';
import { SwipeDto } from '../dto/swipe.dto';

export interface SwipeResult {
  swipe: Swipe;
  is_match: boolean;
  match?: Match;
}

@Injectable()
export class SwipesService {
  constructor(
    @InjectRepository(Swipe)
    private readonly swipesRepo: Repository<Swipe>,
    @InjectRepository(Pet)
    private readonly petsRepo: Repository<Pet>,
    private readonly dataSource: DataSource,
  ) {}

  async registerSwipe(ownerId: string, dto: SwipeDto): Promise<SwipeResult> {
    const swiperPet = await this.petsRepo.findOne({ where: { id: dto.swiper_pet_id } });
    if (!swiperPet) {
      throw new NotFoundException(`Swiper pet with ID ${dto.swiper_pet_id} not found`);
    }

    if (swiperPet.owner_id !== ownerId) {
      throw new ForbiddenException('You can only swipe on behalf of your own pet');
    }

    const swipedPet = await this.petsRepo.findOne({ where: { id: dto.swiped_pet_id } });
    if (!swipedPet) {
      throw new NotFoundException(`Swiped pet with ID ${dto.swiped_pet_id} not found`);
    }

    const existingSwipe = await this.swipesRepo.findOne({
      where: {
        swiper_pet_id: dto.swiper_pet_id,
        swiped_pet_id: dto.swiped_pet_id,
      },
    });

    if (existingSwipe) {
      throw new ConflictException('You have already swiped on this pet');
    }

    // Execute atomic transaction for swipe & match creation
    return this.dataSource.transaction(async (manager) => {
      const swipe = manager.create(Swipe, {
        swiper_pet_id: dto.swiper_pet_id,
        swiped_pet_id: dto.swiped_pet_id,
        direction: dto.direction,
      });

      const savedSwipe = await manager.save(swipe);

      if (dto.direction === SwipeDirection.PASS) {
        return { swipe: savedSwipe, is_match: false };
      }

      // Check if swiped pet already liked swiper pet
      const reciprocalSwipe = await manager.findOne(Swipe, {
        where: {
          swiper_pet_id: dto.swiped_pet_id,
          swiped_pet_id: dto.swiper_pet_id,
          direction: SwipeDirection.LIKE,
        },
      });

      if (!reciprocalSwipe) {
        return { swipe: savedSwipe, is_match: false };
      }

      // Order pet IDs deterministically to maintain unique pair constraint
      const [petAId, petBId] = [dto.swiper_pet_id, dto.swiped_pet_id].sort();

      const existingMatch = await manager.findOne(Match, {
        where: { pet_a_id: petAId, pet_b_id: petBId },
      });

      if (existingMatch) {
        return { swipe: savedSwipe, is_match: true, match: existingMatch };
      }

      const match = manager.create(Match, {
        pet_a_id: petAId,
        pet_b_id: petBId,
        match_type: dto.match_type || MatchType.PLAYDATE,
        status: MatchStatus.ACTIVE,
      });

      const savedMatch = await manager.save(match);
      return { swipe: savedSwipe, is_match: true, match: savedMatch };
    });
  }
}

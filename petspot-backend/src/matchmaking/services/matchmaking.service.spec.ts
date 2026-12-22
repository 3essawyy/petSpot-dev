import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { MatchmakingService } from './matchmaking.service';
import { Match, MatchStatus } from '../entities/match.entity';
import { Swipe } from '../entities/swipe.entity';
import { Pet, PetGender } from '../../pets/entities/pet.entity';
import { PetSpecies } from '../../pets/entities/breed.entity';
import { CompatibilityService } from './compatibility.service';

describe('MatchmakingService', () => {
  let service: MatchmakingService;
  let matchesRepoMock: Partial<Record<keyof Repository<Match>, jest.Mock>>;
  let swipesRepoMock: Partial<Record<keyof Repository<Swipe>, jest.Mock>>;
  let petsRepoMock: Partial<Record<keyof Repository<Pet>, jest.Mock>>;
  let compatibilityServiceMock: { calculateScore: jest.Mock };

  const mockOwnerId = 'owner-uuid-1';
  const petId = 'pet-uuid-1';

  beforeEach(async () => {
    matchesRepoMock = {
      find: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn(),
    };

    swipesRepoMock = {
      find: jest.fn(),
    };

    petsRepoMock = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };

    compatibilityServiceMock = {
      calculateScore: jest.fn().mockReturnValue(85),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MatchmakingService,
        { provide: getRepositoryToken(Match), useValue: matchesRepoMock },
        { provide: getRepositoryToken(Swipe), useValue: swipesRepoMock },
        { provide: getRepositoryToken(Pet), useValue: petsRepoMock },
        { provide: CompatibilityService, useValue: compatibilityServiceMock },
      ],
    }).compile();

    service = module.get<MatchmakingService>(MatchmakingService);
  });

  describe('discoverNearbyPets', () => {
    it('should throw NotFoundException if swiper pet does not exist', async () => {
      (petsRepoMock.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(
        service.discoverNearbyPets(mockOwnerId, { pet_id: 'non-existent', radius_km: 20, limit: 20, offset: 0 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if pet is not owned by requesting user', async () => {
      (petsRepoMock.findOne as jest.Mock).mockResolvedValueOnce({ id: petId, owner_id: 'other-owner' });

      await expect(
        service.discoverNearbyPets(mockOwnerId, { pet_id: petId, radius_km: 20, limit: 20, offset: 0 }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should return candidate cards with calculated compatibility score', async () => {
      (petsRepoMock.findOne as jest.Mock).mockResolvedValueOnce({ id: petId, owner_id: mockOwnerId });
      (swipesRepoMock.find as jest.Mock).mockResolvedValueOnce([{ swiped_pet_id: 'swiped-pet-1' }]);

      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([
          { id: 'candidate-1', name: 'Buddy', species: 'dog', gender: 'male' },
        ]),
      } as unknown as import('typeorm').SelectQueryBuilder<Pet>;

      (petsRepoMock.createQueryBuilder as jest.Mock).mockReturnValue(mockQueryBuilder);

      const cards = await service.discoverNearbyPets(mockOwnerId, {
        pet_id: petId,
        radius_km: 20,
        species: PetSpecies.DOG,
        gender: PetGender.MALE,
        limit: 10,
        offset: 0,
      });

      expect(cards).toHaveLength(1);
      expect(cards[0].pet.name).toBe('Buddy');
      expect(cards[0].compatibility_score).toBe(85);
    });
  });

  describe('getMatches', () => {
    it('should return matches for an owned pet', async () => {
      (petsRepoMock.findOne as jest.Mock).mockResolvedValueOnce({ id: petId, owner_id: mockOwnerId });
      (matchesRepoMock.find as jest.Mock).mockResolvedValueOnce([
        { id: 'match-1', pet_a_id: petId, pet_b_id: 'pet-2', status: MatchStatus.ACTIVE },
      ]);

      const result = await service.getMatches(mockOwnerId, petId);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('match-1');
    });

    it('should throw NotFoundException if pet does not exist', async () => {
      (petsRepoMock.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(service.getMatches(mockOwnerId, petId)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if pet is not owned by requesting user', async () => {
      (petsRepoMock.findOne as jest.Mock).mockResolvedValueOnce({ id: petId, owner_id: 'other-owner' });

      await expect(service.getMatches(mockOwnerId, petId)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('unmatch', () => {
    it('should update match status to UNMATCHED on unmatch call', async () => {
      (matchesRepoMock.findOne as jest.Mock).mockResolvedValueOnce({
        id: 'match-1',
        pet_a: { owner_id: mockOwnerId },
        pet_b: { owner_id: 'other-owner' },
        status: MatchStatus.ACTIVE,
      });
      (matchesRepoMock.save as jest.Mock).mockImplementation((m: Match) => Promise.resolve(m));

      const result = await service.unmatch(mockOwnerId, 'match-1');
      expect(result.status).toBe(MatchStatus.UNMATCHED);
    });

    it('should throw NotFoundException if match does not exist', async () => {
      (matchesRepoMock.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(service.unmatch(mockOwnerId, 'match-1')).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if user is not owner of either pet in match', async () => {
      (matchesRepoMock.findOne as jest.Mock).mockResolvedValueOnce({
        id: 'match-1',
        pet_a: { owner_id: 'user-a' },
        pet_b: { owner_id: 'user-b' },
        status: MatchStatus.ACTIVE,
      });

      await expect(service.unmatch(mockOwnerId, 'match-1')).rejects.toThrow(ForbiddenException);
    });
  });
});


import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { SwipesService } from './swipes.service';
import { Swipe, SwipeDirection } from '../entities/swipe.entity';
import { Pet } from '../../pets/entities/pet.entity';

describe('SwipesService', () => {
  let service: SwipesService;
  let petsRepoMock: Partial<Record<keyof Repository<Pet>, jest.Mock>>;
  let swipesRepoMock: Partial<Record<keyof Repository<Swipe>, jest.Mock>>;
  let dataSourceMock: { transaction: jest.Mock };

  const mockOwnerId = 'owner-uuid-1';
  const swiperPetId = 'pet-uuid-1';
  const swipedPetId = 'pet-uuid-2';

  beforeEach(async () => {
    petsRepoMock = {
      findOne: jest.fn(),
    };

    swipesRepoMock = {
      findOne: jest.fn(),
    };

    dataSourceMock = {
      transaction: jest.fn((cb) =>
        cb({
          create: jest.fn((_entity, data) => data),
          save: jest.fn((data) => Promise.resolve({ id: 'swipe-uuid-1', ...data })),
          findOne: jest.fn().mockResolvedValue(null),
        }),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SwipesService,
        { provide: getRepositoryToken(Swipe), useValue: swipesRepoMock },
        { provide: getRepositoryToken(Pet), useValue: petsRepoMock },
        { provide: DataSource, useValue: dataSourceMock },
      ],
    }).compile();

    service = module.get<SwipesService>(SwipesService);
  });

  it('should throw NotFoundException if swiper pet does not exist', async () => {
    (petsRepoMock.findOne as jest.Mock).mockResolvedValueOnce(null);

    await expect(
      service.registerSwipe(mockOwnerId, {
        swiper_pet_id: swiperPetId,
        swiped_pet_id: swipedPetId,
        direction: SwipeDirection.LIKE,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should throw ForbiddenException if swiper pet belongs to another owner', async () => {
    (petsRepoMock.findOne as jest.Mock).mockResolvedValueOnce({
      id: swiperPetId,
      owner_id: 'other-owner-uuid',
    });

    await expect(
      service.registerSwipe(mockOwnerId, {
        swiper_pet_id: swiperPetId,
        swiped_pet_id: swipedPetId,
        direction: SwipeDirection.LIKE,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should register a pass swipe cleanly without match', async () => {
    (petsRepoMock.findOne as jest.Mock)
      .mockResolvedValueOnce({ id: swiperPetId, owner_id: mockOwnerId })
      .mockResolvedValueOnce({ id: swipedPetId, owner_id: 'owner-2' });

    (swipesRepoMock.findOne as jest.Mock).mockResolvedValueOnce(null);

    const result = await service.registerSwipe(mockOwnerId, {
      swiper_pet_id: swiperPetId,
      swiped_pet_id: swipedPetId,
      direction: SwipeDirection.PASS,
    });

    expect(result.is_match).toBe(false);
    expect(result.swipe.direction).toBe(SwipeDirection.PASS);
  });
});

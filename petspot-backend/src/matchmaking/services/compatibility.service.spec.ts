import { CompatibilityService } from './compatibility.service';
import { PetSpecies } from '../../pets/entities/breed.entity';
import { PetGender } from '../../pets/entities/pet.entity';

describe('CompatibilityService', () => {
  let service: CompatibilityService;

  beforeEach(() => {
    service = new CompatibilityService();
  });

  it('should return high score for same species with matching personality tags', () => {
    const petA = {
      species: PetSpecies.DOG,
      gender: PetGender.MALE,
      personality_tags: ['playful', 'energetic', 'friendly'],
    };

    const petB = {
      species: PetSpecies.DOG,
      gender: PetGender.FEMALE,
      personality_tags: ['playful', 'friendly'],
    };

    const score = service.calculateScore(petA, petB);
    expect(score).toBeGreaterThanOrEqual(80);
  });

  it('should deduct points for species mismatch', () => {
    const petA = {
      species: PetSpecies.DOG,
      personality_tags: ['playful'],
    };

    const petB = {
      species: PetSpecies.CAT,
      personality_tags: ['playful'],
    };

    const score = service.calculateScore(petA, petB);
    expect(score).toBeLessThan(60);
  });
});

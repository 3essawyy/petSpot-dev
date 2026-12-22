import { Injectable } from '@nestjs/common';
import { Pet } from '../../pets/entities/pet.entity';

@Injectable()
export class CompatibilityService {
  calculateScore(petA: Partial<Pet>, petB: Partial<Pet>): number {
    let score = 50; // Base score

    // Species mismatch check
    if (petA.species && petB.species && petA.species === petB.species) {
      score += 20;
    } else {
      score -= 30;
    }

    // Personality tags overlap
    const tagsA = petA.personality_tags || [];
    const tagsB = petB.personality_tags || [];
    if (tagsA.length > 0 && tagsB.length > 0) {
      const commonTags = tagsA.filter((tag) => tagsB.includes(tag));
      score += Math.min(commonTags.length * 10, 30);
    }

    // Gender check (opposite gender bonus for breeding / playdates)
    if (petA.gender && petB.gender && petA.gender !== petB.gender && petA.gender !== 'unknown' && petB.gender !== 'unknown') {
      score += 10;
    }

    // Clamp score between 0 and 100
    return Math.max(0, Math.min(100, score));
  }
}

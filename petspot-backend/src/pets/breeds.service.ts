import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Breed, PetSpecies } from './entities/breed.entity';

@Injectable()
export class BreedsService {
  constructor(
    @InjectRepository(Breed)
    private readonly breedsRepo: Repository<Breed>,
  ) {}

  async searchBreeds(species: PetSpecies, query: string): Promise<Breed[]> {
    if (!query) {
      return this.breedsRepo.find({ where: { species }, take: 20 });
    }
    
    return this.breedsRepo
      .createQueryBuilder('breed')
      .where('breed.species = :species', { species })
      .andWhere('similarity(breed.name, :query) > 0.3', { query })
      .orderBy('similarity(breed.name, :query)', 'DESC')
      .take(20)
      .getMany();
  }

  async getBreedById(id: string): Promise<Breed | null> {
    return this.breedsRepo.findOneBy({ id });
  }
}

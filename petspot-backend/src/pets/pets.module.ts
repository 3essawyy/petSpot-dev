import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Pet } from './entities/pet.entity';
import { Breed } from './entities/breed.entity';
import { PetsController } from './pets.controller';
import { BreedsController } from './breeds.controller';
import { PetsService } from './pets.service';
import { BreedsService } from './breeds.service';

@Module({
  imports: [TypeOrmModule.forFeature([Pet, Breed]), AuthModule],
  controllers: [PetsController, BreedsController],
  providers: [PetsService, BreedsService],
  exports: [PetsService, BreedsService]
})
export class PetsModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Swipe } from './entities/swipe.entity';
import { Match } from './entities/match.entity';
import { Playdate } from './entities/playdate.entity';
import { BreedingInquiry } from './entities/breeding-inquiry.entity';
import { Pet } from '../pets/entities/pet.entity';
import { Profile } from '../auth/entities/profile.entity';
import { MatchmakingService } from './services/matchmaking.service';
import { SwipesService } from './services/swipes.service';
import { PlaydatesService } from './services/playdates.service';
import { CompatibilityService } from './services/compatibility.service';
import { MatchmakingController } from './matchmaking.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Swipe, Match, Playdate, BreedingInquiry, Pet, Profile]),
  ],
  controllers: [MatchmakingController],
  providers: [
    MatchmakingService,
    SwipesService,
    PlaydatesService,
    CompatibilityService,
  ],
  exports: [MatchmakingService, SwipesService, PlaydatesService],
})
export class MatchmakingModule {}

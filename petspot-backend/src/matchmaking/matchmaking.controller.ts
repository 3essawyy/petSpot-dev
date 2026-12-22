import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, UsePipes } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiParam, ApiBody } from '@nestjs/swagger';
import { MatchmakingService } from './services/matchmaking.service';
import { SwipesService } from './services/swipes.service';
import { PlaydatesService } from './services/playdates.service';
import { DiscoverPetsDto, DiscoverPetsSchema, DiscoverPetsDtoSwagger } from './dto/discover-pets.dto';
import { SwipeDto, SwipeSchema, SwipeDtoSwagger } from './dto/swipe.dto';
import { ProposePlaydateDto, ProposePlaydateSchema, ProposePlaydateDtoSwagger } from './dto/propose-playdate.dto';
import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthUser } from '../common/types/auth.types';
import { PlaydateStatus } from './entities/playdate.entity';

@ApiTags('Matchmaking')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('matchmaking')
export class MatchmakingController {
  constructor(
    private readonly matchmakingService: MatchmakingService,
    private readonly swipesService: SwipesService,
    private readonly playdatesService: PlaydatesService,
  ) {}

  @Post('discover')
  @UsePipes(new ZodValidationPipe(DiscoverPetsSchema))
  @ApiOperation({ summary: 'Discover nearby pets for swipe deck' })
  @ApiBody({ type: DiscoverPetsDtoSwagger })
  @ApiResponse({ status: 200, description: 'List of candidate pet cards with compatibility scores' })
  @ApiResponse({ status: 404, description: 'Pet not found' })
  discover(
    @CurrentUser() user: AuthUser,
    @Body() dto: DiscoverPetsDto,
  ) {
    return this.matchmakingService.discoverNearbyPets(user.id, dto);
  }

  @Post('swipes')
  @UsePipes(new ZodValidationPipe(SwipeSchema))
  @ApiOperation({ summary: 'Register a swipe (like or pass)' })
  @ApiBody({ type: SwipeDtoSwagger })
  @ApiResponse({ status: 201, description: 'Swipe registered, returns match object if mutual like occurs' })
  @ApiResponse({ status: 409, description: 'Already swiped on this pet' })
  swipe(
    @CurrentUser() user: AuthUser,
    @Body() dto: SwipeDto,
  ) {
    return this.swipesService.registerSwipe(user.id, dto);
  }

  @Get('matches/:petId')
  @ApiOperation({ summary: 'Get active matches for a pet' })
  @ApiParam({ name: 'petId', type: 'string' })
  @ApiResponse({ status: 200, description: 'List of active matches' })
  getMatches(
    @CurrentUser() user: AuthUser,
    @Param('petId') petId: string,
  ) {
    return this.matchmakingService.getMatches(user.id, petId);
  }

  @Delete('matches/:matchId')
  @ApiOperation({ summary: 'Unmatch a pair' })
  @ApiParam({ name: 'matchId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Match updated to unmatched status' })
  unmatch(
    @CurrentUser() user: AuthUser,
    @Param('matchId') matchId: string,
  ) {
    return this.matchmakingService.unmatch(user.id, matchId);
  }

  @Post('playdates')
  @UsePipes(new ZodValidationPipe(ProposePlaydateSchema))
  @ApiOperation({ summary: 'Propose a playdate' })
  @ApiBody({ type: ProposePlaydateDtoSwagger })
  @ApiResponse({ status: 201, description: 'Playdate proposed successfully' })
  proposePlaydate(
    @CurrentUser() user: AuthUser,
    @Body() dto: ProposePlaydateDto,
  ) {
    return this.playdatesService.propose(user.id, dto);
  }

  @Get('playdates/:matchId')
  @ApiOperation({ summary: 'Get playdates for a match' })
  @ApiParam({ name: 'matchId', type: 'string' })
  @ApiResponse({ status: 200, description: 'List of playdates for the match' })
  getPlaydates(
    @CurrentUser() user: AuthUser,
    @Param('matchId') matchId: string,
  ) {
    return this.playdatesService.findByMatch(user.id, matchId);
  }

  @Patch('playdates/:playdateId')
  @ApiOperation({ summary: 'Respond to a playdate proposal' })
  @ApiParam({ name: 'playdateId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Playdate status updated' })
  respondPlaydate(
    @CurrentUser() user: AuthUser,
    @Param('playdateId') playdateId: string,
    @Body('status') status: PlaydateStatus,
  ) {
    return this.playdatesService.respond(user.id, playdateId, status);
  }
}

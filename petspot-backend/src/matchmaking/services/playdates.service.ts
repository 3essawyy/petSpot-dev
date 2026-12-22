import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Playdate, PlaydateStatus } from '../entities/playdate.entity';
import { Match, MatchStatus } from '../entities/match.entity';
import { Pet } from '../../pets/entities/pet.entity';
import { ProposePlaydateDto } from '../dto/propose-playdate.dto';

@Injectable()
export class PlaydatesService {
  constructor(
    @InjectRepository(Playdate)
    private readonly playdatesRepo: Repository<Playdate>,
    @InjectRepository(Match)
    private readonly matchesRepo: Repository<Match>,
    @InjectRepository(Pet)
    private readonly petsRepo: Repository<Pet>,
  ) {}

  async propose(ownerId: string, dto: ProposePlaydateDto): Promise<Playdate> {
    const match = await this.matchesRepo.findOne({ where: { id: dto.match_id, status: MatchStatus.ACTIVE } });
    if (!match) {
      throw new NotFoundException(`Active match with ID ${dto.match_id} not found`);
    }

    const proposingPet = await this.petsRepo.findOne({ where: { id: dto.proposed_by_pet_id } });
    if (!proposingPet) {
      throw new NotFoundException(`Pet with ID ${dto.proposed_by_pet_id} not found`);
    }

    if (proposingPet.owner_id !== ownerId) {
      throw new ForbiddenException('You can only propose a playdate for your own pet');
    }

    if (match.pet_a_id !== dto.proposed_by_pet_id && match.pet_b_id !== dto.proposed_by_pet_id) {
      throw new ForbiddenException('Proposing pet is not a member of this match');
    }

    const playdateData: Record<string, unknown> = {
      match_id: dto.match_id,
      proposed_by_pet_id: dto.proposed_by_pet_id,
      location_name: dto.location_name,
      scheduled_at: new Date(dto.scheduled_at),
      status: PlaydateStatus.PROPOSED,
    };

    if (dto.location_coords) {
      playdateData.location_coords = () => `ST_SetSRID(ST_MakePoint(${dto.location_coords!.lng}, ${dto.location_coords!.lat}), 4326)`;
    }

    const playdate = this.playdatesRepo.create(playdateData);
    return this.playdatesRepo.save(playdate);
  }

  async findByMatch(ownerId: string, matchId: string): Promise<Playdate[]> {
    const match = await this.matchesRepo.findOne({
      where: { id: matchId },
      relations: { pet_a: true, pet_b: true },
    });

    if (!match) {
      throw new NotFoundException(`Match with ID ${matchId} not found`);
    }

    if (match.pet_a.owner_id !== ownerId && match.pet_b.owner_id !== ownerId) {
      throw new ForbiddenException('You do not have access to playdates for this match');
    }

    return this.playdatesRepo.find({
      where: { match_id: matchId },
      order: { scheduled_at: 'DESC' },
    });
  }

  async respond(ownerId: string, playdateId: string, status: PlaydateStatus): Promise<Playdate> {
    const playdate = await this.playdatesRepo.findOne({
      where: { id: playdateId },
      relations: { match: { pet_a: true, pet_b: true } },
    });

    if (!playdate) {
      throw new NotFoundException(`Playdate with ID ${playdateId} not found`);
    }

    const match = playdate.match;
    if (match.pet_a.owner_id !== ownerId && match.pet_b.owner_id !== ownerId) {
      throw new ForbiddenException('You do not have permission to respond to this playdate');
    }

    // Owner cannot respond to their own proposal
    const proposingPet = playdate.proposed_by_pet_id === match.pet_a_id ? match.pet_a : match.pet_b;
    if (proposingPet.owner_id === ownerId && status === PlaydateStatus.CONFIRMED) {
      throw new BadRequestException('You cannot confirm your own playdate proposal');
    }

    playdate.status = status;
    return this.playdatesRepo.save(playdate);
  }
}

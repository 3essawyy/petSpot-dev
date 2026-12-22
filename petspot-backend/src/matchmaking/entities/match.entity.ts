import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Pet } from '../../pets/entities/pet.entity';

export enum MatchType {
  PLAYDATE = 'playdate',
  BREEDING = 'breeding',
}

export enum MatchStatus {
  ACTIVE = 'active',
  UNMATCHED = 'unmatched',
}

@Entity('matches')
@Index('idx_matches_pet_pair', ['pet_a_id', 'pet_b_id'], { unique: true })
export class Match {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @Index('idx_matches_pet_a_id')
  pet_a_id: string;

  @ManyToOne(() => Pet, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pet_a_id' })
  pet_a: Pet;

  @Column('uuid')
  @Index('idx_matches_pet_b_id')
  pet_b_id: string;

  @ManyToOne(() => Pet, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pet_b_id' })
  pet_b: Pet;

  @Column({
    type: 'enum',
    enum: MatchType,
    enumName: 'match_type_enum',
    default: MatchType.PLAYDATE,
  })
  match_type: MatchType;

  @Column({
    type: 'enum',
    enum: MatchStatus,
    enumName: 'match_status_enum',
    default: MatchStatus.ACTIVE,
  })
  status: MatchStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}

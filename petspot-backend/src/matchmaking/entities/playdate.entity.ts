import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Match } from './match.entity';
import { Pet } from '../../pets/entities/pet.entity';

export enum PlaydateStatus {
  PROPOSED = 'proposed',
  CONFIRMED = 'confirmed',
  DECLINED = 'declined',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

@Entity('playdates')
export class Playdate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @Index('idx_playdates_match_id')
  match_id: string;

  @ManyToOne(() => Match, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match: Match;

  @Column('uuid')
  proposed_by_pet_id: string;

  @ManyToOne(() => Pet, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'proposed_by_pet_id' })
  proposed_by_pet: Pet;

  @Column({ type: 'varchar', length: 255 })
  location_name: string;

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  location_coords: unknown;

  @Column({ type: 'timestamptz' })
  scheduled_at: Date;

  @Column({
    type: 'enum',
    enum: PlaydateStatus,
    enumName: 'playdate_status_enum',
    default: PlaydateStatus.PROPOSED,
  })
  status: PlaydateStatus;

  @Column({ type: 'smallint', nullable: true })
  rating_a: number;

  @Column({ type: 'smallint', nullable: true })
  rating_b: number;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

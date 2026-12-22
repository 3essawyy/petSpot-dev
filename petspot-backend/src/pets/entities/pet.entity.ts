import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { PetSpecies } from './breed.entity';
import { Profile } from '../../auth/entities/profile.entity';

export enum PetGender {
  MALE = 'male',
  FEMALE = 'female',
  UNKNOWN = 'unknown',
}

export enum ActivityStatus {
  ACTIVE = 'active',
  LOOKING_FOR_PLAYMATES = 'looking_for_playmates',
  AVAILABLE_FOR_BREEDING = 'available_for_breeding',
  RETIRED = 'retired',
  DECEASED = 'deceased',
}

export enum ProfileVisibility {
  PUBLIC = 'public',
  FRIENDS_ONLY = 'friends_only',
  PRIVATE = 'private',
}

@Entity('pets')
export class Pet {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @Index('idx_pets_owner_id')
  owner_id: string;

  @ManyToOne(() => Profile)
  @JoinColumn({ name: 'owner_id' })
  owner: Profile;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'enum', enum: PetSpecies, enumName: 'pet_species_enum' })
  @Index('idx_pets_species')
  species: PetSpecies;

  @Column('jsonb', { default: [] })
  breed_ids: string[];

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  age: number;

  @Column({ type: 'enum', enum: PetGender, enumName: 'pet_gender_enum' })
  gender: PetGender;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  weight: number;

  @Column({ type: 'boolean', default: false })
  neutered: boolean;

  @Column('jsonb', { default: [] })
  photos: string[];

  @Column({ type: 'text', nullable: true })
  bio: string;

  @Column('jsonb', { default: [] })
  personality_tags: string[];

  @Column({
    type: 'enum',
    enum: ActivityStatus,
    enumName: 'activity_status_enum',
    default: ActivityStatus.ACTIVE
  })
  @Index('idx_pets_activity_status')
  activity_status: ActivityStatus;

  @Column({
    type: 'enum',
    enum: ProfileVisibility,
    enumName: 'profile_visibility_enum',
    default: ProfileVisibility.PUBLIC
  })
  visibility: ProfileVisibility;

  @Column('jsonb', { default: [] })
  verification_badges: string[];

  @Column({ type: 'boolean', default: false })
  is_deceased: boolean;

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  @Index('idx_pets_location', { spatial: true })
  location: unknown;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Match } from './match.entity';
import { Pet } from '../../pets/entities/pet.entity';

export enum BreedingInquiryStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  DECLINED = 'declined',
}

@Entity('breeding_inquiries')
export class BreedingInquiry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @Index('idx_breeding_inquiries_match_id')
  match_id: string;

  @ManyToOne(() => Match, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match: Match;

  @Column('uuid')
  proposer_pet_id: string;

  @ManyToOne(() => Pet, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'proposer_pet_id' })
  proposer_pet: Pet;

  @Column('uuid')
  target_pet_id: string;

  @ManyToOne(() => Pet, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'target_pet_id' })
  target_pet: Pet;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', length: 512, nullable: true })
  health_cert_url: string;

  @Column({
    type: 'enum',
    enum: BreedingInquiryStatus,
    enumName: 'breeding_inquiry_status_enum',
    default: BreedingInquiryStatus.PENDING,
  })
  status: BreedingInquiryStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

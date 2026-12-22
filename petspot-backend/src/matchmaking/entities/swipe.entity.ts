import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Pet } from '../../pets/entities/pet.entity';

export enum SwipeDirection {
  LIKE = 'like',
  PASS = 'pass',
}

@Entity('swipes')
@Index('idx_swipes_swiper_swiped', ['swiper_pet_id', 'swiped_pet_id'], { unique: true })
export class Swipe {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @Index('idx_swipes_swiper_id')
  swiper_pet_id: string;

  @ManyToOne(() => Pet, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'swiper_pet_id' })
  swiper_pet: Pet;

  @Column('uuid')
  @Index('idx_swipes_swiped_id')
  swiped_pet_id: string;

  @ManyToOne(() => Pet, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'swiped_pet_id' })
  swiped_pet: Pet;

  @Column({
    type: 'enum',
    enum: SwipeDirection,
    enumName: 'swipe_direction_enum',
  })
  direction: SwipeDirection;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}

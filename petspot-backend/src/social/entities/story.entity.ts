import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Profile } from '../../auth/entities/profile.entity';

@Entity('stories')
export class Story {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  author_id: string;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'author_id' })
  author: Profile;

  @Column('text')
  media_url: string;

  @Column('timestamp')
  @Index() // Helpful for cleanup worker
  expires_at: Date;

  @CreateDateColumn()
  created_at: Date;
}

import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Thread } from './thread.entity';
import { Profile } from '../../auth/entities/profile.entity';

@Entity('thread_participants')
@Index('idx_thread_participants_thread_user', ['thread_id', 'user_id'], { unique: true })
export class ThreadParticipant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @Index('idx_thread_participants_thread_id')
  thread_id: string;

  @ManyToOne(() => Thread, (thread) => thread.participants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thread_id' })
  thread: Thread;

  @Column('uuid')
  @Index('idx_thread_participants_user_id')
  user_id: string;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Profile;

  @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  last_read_at: Date;

  @Column({ type: 'boolean', default: false })
  is_muted: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}

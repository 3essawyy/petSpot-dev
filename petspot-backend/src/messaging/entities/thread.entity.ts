import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { ThreadParticipant } from './thread-participant.entity';
import { Message } from './message.entity';

export enum ThreadType {
  DIRECT = 'direct',
  GROUP = 'group',
}

export enum ThreadContextType {
  MATCH = 'match',
  BOOKING = 'booking',
  MARKETPLACE = 'marketplace',
  GENERAL = 'general',
}

@Entity('threads')
export class Thread {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: ThreadType,
    enumName: 'thread_type_enum',
    default: ThreadType.DIRECT,
  })
  type: ThreadType;

  @Column({
    type: 'enum',
    enum: ThreadContextType,
    enumName: 'thread_context_type_enum',
    default: ThreadContextType.GENERAL,
  })
  context_type: ThreadContextType;

  @Column('uuid', { nullable: true })
  context_id: string;

  @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  last_message_at: Date;

  @Column({ type: 'boolean', default: false })
  is_archived: boolean;

  @OneToMany(() => ThreadParticipant, (participant) => participant.thread, { cascade: true })
  participants: ThreadParticipant[];

  @OneToMany(() => Message, (message) => message.thread)
  messages: Message[];

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

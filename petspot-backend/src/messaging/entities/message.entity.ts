import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Thread } from './thread.entity';
import { Profile } from '../../auth/entities/profile.entity';

export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  VOICE = 'voice',
  LOCATION = 'location',
  CARD = 'card',
}

@Entity('messages')
export class Message {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @Index('idx_messages_thread_id')
  thread_id: string;

  @ManyToOne(() => Thread, (thread) => thread.messages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thread_id' })
  thread: Thread;

  @Column('uuid')
  @Index('idx_messages_sender_id')
  sender_id: string;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sender_id' })
  sender: Profile;

  @Column({
    type: 'enum',
    enum: MessageType,
    enumName: 'message_type_enum',
    default: MessageType.TEXT,
  })
  type: MessageType;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'varchar', length: 512, nullable: true })
  media_url: string;

  @Column('jsonb', { default: [] })
  read_by: string[];

  @CreateDateColumn({ type: 'timestamptz' })
  @Index('idx_messages_created_at')
  created_at: Date;
}

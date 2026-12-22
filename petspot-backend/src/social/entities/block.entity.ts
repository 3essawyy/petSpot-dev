import { Entity, PrimaryColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Profile } from '../../auth/entities/profile.entity';

@Entity('blocks')
export class Block {
  @PrimaryColumn('uuid')
  blocker_id: string;

  @PrimaryColumn('uuid')
  blocked_id: string;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'blocker_id' })
  blocker: Profile;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'blocked_id' })
  blocked: Profile;

  @CreateDateColumn()
  created_at: Date;
}

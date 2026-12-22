import { Entity, PrimaryColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Profile } from '../../auth/entities/profile.entity';

@Entity('follows')
export class Follow {
  @PrimaryColumn('uuid')
  follower_id: string;

  @PrimaryColumn('uuid')
  following_id: string;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'follower_id' })
  follower: Profile;

  @ManyToOne(() => Profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'following_id' })
  following: Profile;

  @CreateDateColumn()
  created_at: Date;
}

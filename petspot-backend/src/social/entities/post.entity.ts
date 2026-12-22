import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Profile } from '../../auth/entities/profile.entity';
import { Comment } from './comment.entity';

@Entity('posts')
export class Post {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  author_id: string;

  @ManyToOne(() => Profile)
  @JoinColumn({ name: 'author_id' })
  author: Profile;

  @Column('text')
  caption: string;

  @Column('jsonb', { default: [] })
  media_urls: string[];

  @Column({ nullable: true })
  location_city: string;

  @Column({ default: false })
  is_hidden: boolean;

  @Column('int', { default: 0 })
  like_count: number;

  @Column('int', { default: 0 })
  comment_count: number;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  @OneToMany(() => Comment, (comment) => comment.post)
  comments: Comment[];

  is_liked?: boolean;
}

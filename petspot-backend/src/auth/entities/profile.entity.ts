import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum AuthProvider {
  EMAIL = 'email',
  GOOGLE = 'google',
  APPLE = 'apple',
  FACEBOOK = 'facebook',
  PHONE = 'phone',
}

export enum AccountType {
  PET_OWNER = 'pet_owner',
  SERVICE_PROVIDER = 'service_provider',
  VENDOR = 'vendor',
}

export enum UserRole {
  OWNER = 'owner',
  SERVICE_PROVIDER = 'service_provider',
  VENDOR = 'vendor',
  MODERATOR = 'moderator',
  ADMIN = 'admin',
}

@Entity('profiles')
export class Profile {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column({ unique: true, length: 30 })
  username: string;

  @Column({ name: 'password_hash' })
  password_hash: string;

  @Column({ name: 'display_name', length: 50 })
  display_name: string;

  @Column({ name: 'avatar_url', nullable: true, type: 'text' })
  avatar_url: string | null;

  @Column({ nullable: true, type: 'text' })
  bio: string | null;

  @Column({ type: 'varchar', nullable: true, length: 20 })
  phone: string | null;

  @Column({
    type: 'enum',
    enum: AccountType,
    name: 'account_type',
    default: AccountType.PET_OWNER,
  })
  account_type: AccountType;

  @Column({
    type: 'enum',
    enum: AuthProvider,
    name: 'auth_provider',
    default: AuthProvider.EMAIL,
  })
  auth_provider: AuthProvider;

  @Column({ type: 'simple-array', default: 'owner' })
  roles: UserRole[];

  @Column({ name: 'location_city', type: 'varchar', nullable: true, length: 100 })
  location_city: string | null;

  @Column({ name: 'is_verified', default: false })
  is_verified: boolean;

  @Column({ name: 'is_active', default: true })
  is_active: boolean;

  @Column({ name: 'is_suspended', default: false })
  is_suspended: boolean;

  @Column({ name: 'is_private', default: false })
  is_private: boolean;

  @Column({ name: 'device_tokens', type: 'jsonb', default: [] })
  device_tokens: Array<{ token: string; platform: string }>;

  @Column({ name: 'notification_preferences', type: 'jsonb', default: {} })
  notification_preferences: Record<string, unknown>;

  @Column({ name: 'followers_count', default: 0 })
  followers_count: number;

  @Column({ name: 'following_count', default: 0 })
  following_count: number;

  @Column({ name: 'pet_count', default: 0 })
  pet_count: number;

  @Column({ name: 'two_factor_secret', type: 'varchar', nullable: true, length: 255 })
  two_factor_secret: string | null;

  @Column({ name: 'last_login_at', nullable: true, type: 'timestamptz' })
  last_login_at: Date | null;

  @Column({ name: 'deleted_at', nullable: true, type: 'timestamptz' })
  deleted_at: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updated_at: Date;
}

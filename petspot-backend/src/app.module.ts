import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { PetsModule } from './pets/pets.module';
import { SocialModule } from './social/social.module';
import { MatchmakingModule } from './matchmaking/matchmaking.module';
import { MessagingModule } from './messaging/messaging.module';
import { dataSourceOptions } from './config/database';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    // ── Global config (process.env → ConfigService) ─────────────────────────
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),

    // ── TypeORM (PostgreSQL + PostGIS) ───────────────────────────────────────
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const dbUrl = configService.get<string>('DATABASE_URL');
        return {
          ...dataSourceOptions,
          // Override with runtime config values, supporting single connection URL
          ...(dbUrl
            ? { url: dbUrl }
            : {
                host: configService.get<string>('DATABASE_HOST') || 'localhost',
                port: configService.get<number>('DATABASE_PORT') || 5432,
                username: configService.get<string>('DATABASE_USER') || 'petspot',
                password: configService.get<string>('DATABASE_PASSWORD') || 'petspot_dev',
                database: configService.get<string>('DATABASE_NAME') || 'petspot',
              }),
          // autoLoadEntities: picks up entities registered via forFeature() in any module
          autoLoadEntities: true,
          synchronize: false,
          logging: configService.get<string>('NODE_ENV') === 'development',
        } as TypeOrmModuleOptions;
      },
    }),

    // ── Rate limiting (Redis-backed in prod, in-memory in dev) ───────────────
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),

    // ── Feature modules ──────────────────────────────────────────────────────
    AuthModule,
    UsersModule,
    PetsModule,
    SocialModule,
    MatchmakingModule,
    MessagingModule,
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}

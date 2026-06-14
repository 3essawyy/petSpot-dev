import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { AuthGuard } from '../common/guards/auth.guard';

@Module({
  controllers: [UsersController],
  providers: [UsersService, AuthGuard],
  exports: [],
})
export class UsersModule {}

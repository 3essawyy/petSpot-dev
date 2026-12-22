import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Thread } from './entities/thread.entity';
import { ThreadParticipant } from './entities/thread-participant.entity';
import { Message } from './entities/message.entity';
import { Profile } from '../auth/entities/profile.entity';
import { MessagingService } from './services/messaging.service';
import { PushService } from './services/push.service';
import { MessagingGateway } from './messaging.gateway';
import { MessagingController } from './messaging.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Thread, ThreadParticipant, Message, Profile]),
  ],
  controllers: [MessagingController],
  providers: [
    MessagingService,
    PushService,
    MessagingGateway,
  ],
  exports: [MessagingService, MessagingGateway],
})
export class MessagingModule {}

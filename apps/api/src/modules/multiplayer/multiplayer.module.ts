import { Module } from '@nestjs/common';
import { MultiplayerController } from './multiplayer.controller';
import { MultiplayerGateway } from './multiplayer.gateway';
import { MultiplayerService } from './multiplayer.service';

@Module({
  controllers: [MultiplayerController],
  providers: [MultiplayerService, MultiplayerGateway],
})
export class MultiplayerModule {}

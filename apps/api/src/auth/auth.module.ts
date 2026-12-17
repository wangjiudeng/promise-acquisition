import { Module } from '@nestjs/common';
import { HealthController } from '../health.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  controllers: [AuthController, HealthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}

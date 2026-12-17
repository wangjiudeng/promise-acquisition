import { Module } from '@nestjs/common';
import { ContentModule } from '../content/content.module';
import { DiagnosisModule } from '../diagnosis/diagnosis.module';
import { DemoController } from './demo.controller';
import { DemoService } from './demo.service';

@Module({
  imports: [DiagnosisModule, ContentModule],
  controllers: [DemoController],
  providers: [DemoService],
})
export class DemoModule {}

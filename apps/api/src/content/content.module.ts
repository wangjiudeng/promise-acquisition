import { Module } from '@nestjs/common';
import { DiagnosisModule } from '../diagnosis/diagnosis.module';
import { ContentController } from './content.controller';
import { ContentService } from './content.service';

@Module({
  imports: [DiagnosisModule],
  controllers: [ContentController],
  providers: [ContentService],
  exports: [ContentService],
})
export class ContentModule {}

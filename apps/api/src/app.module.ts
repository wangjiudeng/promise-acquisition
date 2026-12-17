import { Module } from '@nestjs/common';
import { CoreModule } from './core.module';
import { DiagnosisModule } from './diagnosis/diagnosis.module';
import { ContentModule } from './content/content.module';
import { MediaModule } from './media/media.module';
import { DemoModule } from './demo/demo.module';

@Module({
  imports: [CoreModule, DiagnosisModule, ContentModule, MediaModule, DemoModule],
})
export class AppModule {}

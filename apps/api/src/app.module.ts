import { Module } from '@nestjs/common';
import { CoreModule } from './core.module';
import { AuthModule } from './auth/auth.module';
import { DiagnosisModule } from './diagnosis/diagnosis.module';
import { ContentModule } from './content/content.module';
import { MediaModule } from './media/media.module';
import { DemoModule } from './demo/demo.module';
import { LeadsModule } from './leads/leads.module';
import { PublishModule } from './publish/publish.module';
import { PacksModule } from './packs/packs.module';

@Module({
  imports: [CoreModule, AuthModule, DiagnosisModule, ContentModule, MediaModule, DemoModule, LeadsModule, PublishModule, PacksModule],
})
export class AppModule {}

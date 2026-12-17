import { Global, Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { LLM_PROVIDER } from './providers/llm.provider';
import { MockLlmProvider } from './providers/llm.mock';
import { VIDEO_PROVIDER } from './providers/video.provider';
import { MockVideoProvider, JimengVideoProvider } from './providers/video.mock';
import { StoreService } from './store/store.service';

/**
 * 全局核心模块：数据库、存储与外部能力。
 *
 * 换模型、换渲染器只改这里的一行 useFactory，业务代码不受影响。
 */
@Global()
@Module({
  imports: [DbModule],
  providers: [
    StoreService,
    { provide: LLM_PROVIDER, useFactory: () => new MockLlmProvider() },
    {
      provide: VIDEO_PROVIDER,
      useFactory: () =>
        process.env.VIDEO_PROVIDER === 'jimeng' ? new JimengVideoProvider() : new MockVideoProvider(),
    },
  ],
  exports: [StoreService, LLM_PROVIDER, VIDEO_PROVIDER],
})
export class CoreModule {}

import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { assertAllPacksValid, listPacks } from '@pa/domain';

async function bootstrap() {
  // 坏包不要带病上线
  assertAllPacksValid();

  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: true });
  app.setGlobalPrefix('api');

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);

  console.log(`[promise-acquisition] api on http://localhost:${port}/api`);
  console.log(`[promise-acquisition] packs: ${listPacks().map((p) => `${p.name}(${p.status})`).join(', ')}`);
}

bootstrap();

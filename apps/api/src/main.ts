import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { static as expressStatic } from 'express';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { assertAllPacksValid, listPacks } from '@pa/domain';
import { DbService } from './db/db.service';
import { runAsUser } from './auth/context';

/** 不需要登录就能打的接口 */
const PUBLIC = ['/api/auth/login', '/api/health'];

async function bootstrap() {
  // 坏包不要带病上线
  assertAllPacksValid();

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors({ origin: true });
  app.setGlobalPrefix('api');

  const db = app.get(DbService);

  // 身份：x-pa-user 里带的是登录时发出去的 id。
  // 放进 AsyncLocalStorage，业务层不用一层层传，也不可能漏掉某个 where user_id。
  app.use((req: Request, res: Response, next: NextFunction) => {
    const path = req.path;
    if (!path.startsWith('/api')) return next();
    if (PUBLIC.some((p) => path === p || path.startsWith(`${p}/`))) return next();

    const userId = String(req.headers['x-pa-user'] ?? '');
    const known = userId
      ? db.db.prepare('SELECT id FROM users WHERE id = ?').get(userId)
      : undefined;
    if (!known) {
      res.status(401).json({ statusCode: 401, message: '请先用邀请码进入' });
      return;
    }

    runAsUser(userId, () => next());
  });

  // 一个进程同时把两个前端发出去：手机端在 /，PC 在 /pc。
  // 试用阶段少一个域名、少一次跨域配置，就少一处会出问题的地方。
  const http = app.getHttpAdapter().getInstance();
  const mobileDist = resolve(__dirname, '../../mobile/dist');
  const pcDist = resolve(__dirname, '../../pc/dist');

  if (existsSync(pcDist)) http.use('/pc', expressStatic(pcDist));
  if (existsSync(mobileDist)) http.use('/', expressStatic(mobileDist));

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, '0.0.0.0');

  console.log(`[promise-acquisition] api  http://localhost:${port}/api`);
  console.log(`[promise-acquisition] db   ${db.file}`);
  console.log(
    `[promise-acquisition] web  ${existsSync(mobileDist) ? `http://localhost:${port}/` : '（未构建）'} · PC ${
      existsSync(pcDist) ? `http://localhost:${port}/pc` : '（未构建）'
    }`,
  );
  console.log(`[promise-acquisition] packs: ${listPacks().map((p) => `${p.name}(${p.status})`).join(', ')}`);
}

bootstrap();

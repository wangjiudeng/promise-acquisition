import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * 数据库。用 Node 自带的 node:sqlite，不引第三方驱动、不用编译、不用另装服务。
 *
 * 为什么不是 Postgres：给几个朋友试用时，多一个要维护的服务就多一处会挂的地方。
 * 一个文件、一条命令备份、拷走就能迁移。等真有几十个付费客户再换，
 * 换的时候只动这一层和 store.service.ts（业务层签名不变）。
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  name       TEXT,
  invite_code TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS diagnoses (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  pack_id    TEXT NOT NULL,
  city       TEXT,
  step       INTEGER NOT NULL DEFAULT 1,
  payload    TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_diagnoses_user ON diagnoses(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS video_jobs (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  script_id   TEXT NOT NULL,
  entry       TEXT NOT NULL,
  provider    TEXT NOT NULL,
  status      TEXT NOT NULL,
  progress    INTEGER NOT NULL DEFAULT 0,
  output_url  TEXT,
  cover_url   TEXT,
  message     TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jobs_user ON video_jobs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS signals (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  script_id  TEXT NOT NULL,
  platform   TEXT,
  text       TEXT NOT NULL,
  valid      INTEGER NOT NULL,
  kind       TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_signals_user ON signals(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS packs (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  name       TEXT NOT NULL,
  payload    TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_packs_user ON packs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS leads (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  script_id   TEXT,
  question    TEXT NOT NULL,
  stage       TEXT NOT NULL,
  source      TEXT,
  note        TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_leads_user ON leads(user_id, created_at DESC);
`;

@Injectable()
export class DbService implements OnModuleDestroy {
  readonly db: DatabaseSync;
  readonly file: string;

  constructor() {
    this.file = resolve(process.env.DB_FILE ?? 'data/app.db');
    mkdirSync(dirname(this.file), { recursive: true });

    this.db = new DatabaseSync(this.file);
    // WAL：读写不互相堵，几个人同时用也不会卡
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec(SCHEMA);
  }

  onModuleDestroy() {
    this.db.close();
  }
}

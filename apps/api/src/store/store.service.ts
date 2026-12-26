import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { DatabaseSync } from 'node:sqlite';
import type {
  Diagnosis,
  IndustryPack,
  Lead,
  LeadStage,
  PromiseCard,
  Script,
  SignalItem,
  VideoJob,
} from '@pa/domain';
import { currentUserId } from '../auth/context';
import { DbService } from '../db/db.service';

type Row = Record<string, unknown>;

/**
 * 数据存取层。
 *
 * 所有查询都按当前用户过滤，user_id 不靠调用方传，靠请求上下文拿——
 * 这样写业务代码时，连"忘了带用户"的机会都没有。
 *
 * 表结构上做了一件事：可查的字段拆成列（user_id / pack_id / step / created_at），
 * 嵌套结构（风险、承诺、脚本、证据）整体塞进 payload JSON。
 * 试用阶段这些嵌套只在一条诊断内部被读写，拆表只会换来实现复杂度和 join 成本。
 */
@Injectable()
export class StoreService {
  private readonly db: DatabaseSync;

  constructor(dbService: DbService) {
    this.db = dbService.db;
  }

  id(prefix: string) {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }

  now() {
    return new Date().toISOString();
  }

  private uid(): string {
    const userId = currentUserId();
    if (!userId) throw new UnauthorizedException('未登录');
    return userId;
  }

  /* ---------------- 用户 ---------------- */

  /**
   * 一个邀请码就是一个人。
   *
   * 同一个码在手机上登录、再到电脑上登录，看到的是同一批单子——
   * 否则手机上传完聊天记录，到电脑上发现是空的，会以为东西丢了。
   */
  findOrCreateUserByCode(code: string, name?: string): { id: string; name: string } {
    const found = this.db
      .prepare('SELECT id, name FROM users WHERE invite_code = ? ORDER BY created_at ASC')
      .get(code) as Row | undefined;

    if (!found) return this.createUser(name, code);

    const nextName = (name ?? '').trim();
    if (nextName && nextName !== found.name) {
      this.db.prepare('UPDATE users SET name = ? WHERE id = ?').run(nextName, String(found.id));
      return { id: String(found.id), name: nextName };
    }
    return { id: String(found.id), name: String(found.name ?? '朋友') };
  }

  createUser(name?: string, inviteCode?: string): { id: string; name: string } {
    const id = this.id('u');
    const finalName = (name ?? '').trim() || '朋友';
    this.db
      .prepare('INSERT INTO users (id, name, invite_code, created_at) VALUES (?, ?, ?, ?)')
      .run(id, finalName, inviteCode ?? process.env.TRIAL_CODE ?? '', this.now());
    return { id, name: finalName };
  }

  getUser(id: string): { id: string; name: string } | null {
    const row = this.db.prepare('SELECT id, name FROM users WHERE id = ?').get(id) as Row | undefined;
    return row ? { id: String(row.id), name: String(row.name ?? '朋友') } : null;
  }

  /* ---------------- 诊断 ---------------- */

  createDiagnosis(d: Diagnosis) {
    this.saveDiagnosis(d);
  }

  saveDiagnosis(d: Diagnosis) {
    const userId = this.uid();
    const payload = JSON.stringify(d);
    this.db
      .prepare(
        `INSERT INTO diagnoses (id, user_id, pack_id, city, step, payload, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           pack_id = excluded.pack_id,
           city = excluded.city,
           step = excluded.step,
           payload = excluded.payload,
           updated_at = excluded.updated_at`,
      )
      .run(d.id, userId, d.packId, d.city, d.step, payload, d.createdAt, this.now());
  }

  getDiagnosis(id: string): Diagnosis | null {
    const row = this.db
      .prepare('SELECT payload FROM diagnoses WHERE id = ? AND user_id = ?')
      .get(id, this.uid()) as Row | undefined;
    return row ? (JSON.parse(String(row.payload)) as Diagnosis) : null;
  }

  listDiagnosisSummaries() {
    const rows = this.db
      .prepare('SELECT payload, created_at FROM diagnoses WHERE user_id = ? ORDER BY created_at DESC')
      .all(this.uid()) as Row[];

    return rows.map((row) => {
      const d = JSON.parse(String(row.payload)) as Diagnosis;
      return {
        id: d.id,
        packId: d.packId,
        city: d.city,
        step: d.step,
        createdAt: String(row.created_at),
        verifiedRisks: d.risks.filter((r) => r.status === 'verified').length,
        promises: d.promises.length,
        scripts: d.scripts.length,
        topRisk: d.risks[0]?.title ?? '',
        promise: d.promises[0] ?? null,
      };
    });
  }

  /** 承诺按 id 找，payload 里没有索引，所以扫当前用户的全部诊断——试用规模下只有几十条 */
  findPromise(promiseId: string): { diagnosis: Diagnosis; promise: PromiseCard } | null {
    for (const summary of this.listDiagnosisSummaries()) {
      const d = this.getDiagnosis(summary.id);
      if (!d) continue;
      const promise = d.promises.find((p) => p.id === promiseId);
      if (promise) return { diagnosis: d, promise };
    }
    return null;
  }

  findScript(scriptId: string): { diagnosis: Diagnosis; script: Script } | null {
    for (const summary of this.listDiagnosisSummaries()) {
      const d = this.getDiagnosis(summary.id);
      if (!d) continue;
      const script = d.scripts.find((s) => s.id === scriptId);
      if (script) return { diagnosis: d, script };
    }
    return null;
  }

  /* ---------------- 出片任务 ---------------- */

  saveVideo(job: VideoJob) {
    this.db
      .prepare(
        `INSERT INTO video_jobs (id, user_id, script_id, entry, provider, status, progress, output_url, cover_url, message, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           progress = excluded.progress,
           output_url = excluded.output_url,
           cover_url = excluded.cover_url,
           message = excluded.message`,
      )
      .run(
        job.id,
        this.uid(),
        job.scriptId,
        job.entry,
        job.provider,
        job.status,
        job.progress,
        job.outputUrl ?? null,
        job.coverUrl ?? null,
        job.message ?? null,
        job.createdAt,
      );
  }

  getVideo(id: string): VideoJob | null {
    const row = this.db
      .prepare('SELECT * FROM video_jobs WHERE id = ? AND user_id = ?')
      .get(id, this.uid()) as Row | undefined;
    return row ? this.toJob(row) : null;
  }

  listVideos(): VideoJob[] {
    const rows = this.db
      .prepare('SELECT * FROM video_jobs WHERE user_id = ? ORDER BY created_at DESC')
      .all(this.uid()) as Row[];
    return rows.map((row) => this.toJob(row));
  }

  private toJob(row: Row): VideoJob {
    return {
      id: String(row.id),
      scriptId: String(row.script_id),
      entry: String(row.entry) as VideoJob['entry'],
      provider: String(row.provider),
      status: String(row.status) as VideoJob['status'],
      progress: Number(row.progress),
      outputUrl: row.output_url ? String(row.output_url) : undefined,
      coverUrl: row.cover_url ? String(row.cover_url) : undefined,
      message: row.message ? String(row.message) : undefined,
      createdAt: String(row.created_at),
    };
  }

  /* ---------------- 线索 ---------------- */

  saveLead(lead: Lead) {
    this.db
      .prepare(
        `INSERT INTO leads (id, user_id, script_id, question, stage, source, note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           script_id = excluded.script_id,
           question = excluded.question,
           stage = excluded.stage,
           source = excluded.source,
           note = excluded.note,
           updated_at = excluded.updated_at`,
      )
      .run(
        lead.id,
        this.uid(),
        lead.scriptId ?? null,
        lead.question,
        lead.stage,
        lead.source ?? null,
        lead.note ?? null,
        lead.createdAt,
        lead.updatedAt,
      );
    return lead;
  }

  getLead(id: string): Lead | null {
    const row = this.db.prepare('SELECT * FROM leads WHERE id = ? AND user_id = ?').get(id, this.uid()) as
      | Row
      | undefined;
    return row ? this.toLead(row) : null;
  }

  listLeads(): Lead[] {
    const rows = this.db
      .prepare('SELECT * FROM leads WHERE user_id = ? ORDER BY created_at DESC')
      .all(this.uid()) as Row[];
    return rows.map((row) => this.toLead(row));
  }

  deleteLead(id: string): boolean {
    const res = this.db.prepare('DELETE FROM leads WHERE id = ? AND user_id = ?').run(id, this.uid());
    return Number(res.changes) > 0;
  }

  /* ---------------- 用户自建行业包 ---------------- */

  savePack(pack: IndustryPack) {
    const now = this.now();
    this.db
      .prepare(
        `INSERT INTO packs (id, user_id, name, payload, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           payload = excluded.payload,
           updated_at = excluded.updated_at`,
      )
      .run(pack.id, this.uid(), pack.name, JSON.stringify(pack), now, now);
    return pack;
  }

  /** 启动时用：不带用户上下文，把所有用户包都捞出来注册 */
  allUserPacks(): IndustryPack[] {
    const rows = this.db.prepare('SELECT payload FROM packs').all() as Row[];
    return rows.map((row) => JSON.parse(String(row.payload)) as IndustryPack);
  }

  listUserPacks(): IndustryPack[] {
    const rows = this.db
      .prepare('SELECT payload FROM packs WHERE user_id = ? ORDER BY created_at DESC')
      .all(this.uid()) as Row[];
    return rows.map((row) => JSON.parse(String(row.payload)) as IndustryPack);
  }

  ownsPack(id: string): boolean {
    const row = this.db
      .prepare('SELECT id FROM packs WHERE id = ? AND user_id = ?')
      .get(id, this.uid());
    return Boolean(row);
  }

  deletePack(id: string): boolean {
    const res = this.db.prepare('DELETE FROM packs WHERE id = ? AND user_id = ?').run(id, this.uid());
    return Number(res.changes) > 0;
  }

  private toLead(row: Row): Lead {
    return {
      id: String(row.id),
      scriptId: row.script_id ? String(row.script_id) : undefined,
      question: String(row.question),
      stage: String(row.stage) as LeadStage,
      source: row.source ? String(row.source) : undefined,
      note: row.note ? String(row.note) : undefined,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  /* ---------------- 信号 ---------------- */

  addSignal(item: SignalItem) {
    this.db
      .prepare(
        'INSERT INTO signals (id, user_id, script_id, platform, text, valid, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        item.id,
        this.uid(),
        item.scriptId,
        item.platform,
        item.text,
        item.valid ? 1 : 0,
        item.kind,
        this.now(),
      );
    return item;
  }

  listSignals(scriptId?: string): SignalItem[] {
    const sql = scriptId
      ? 'SELECT * FROM signals WHERE user_id = ? AND script_id = ? ORDER BY created_at ASC'
      : 'SELECT * FROM signals WHERE user_id = ? ORDER BY created_at ASC';
    const args: string[] = scriptId ? [this.uid(), scriptId] : [this.uid()];
    const rows = this.db.prepare(sql).all(...args) as Row[];

    return rows.map((row) => ({
      id: String(row.id),
      scriptId: String(row.script_id),
      platform: String(row.platform ?? ''),
      text: String(row.text),
      valid: Number(row.valid) === 1,
      kind: String(row.kind) as SignalItem['kind'],
    }));
  }
}

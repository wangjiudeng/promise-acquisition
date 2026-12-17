import { Injectable } from '@nestjs/common';
import type { Diagnosis, SignalItem, VideoJob } from '@pa/domain';

/**
 * 首版存储：进程内 Map。
 *
 * 接口按仓储的用法写（按 id 取、按 id 存），
 * 换 Postgres 时只替换这个类的实现，service 不需要动。
 */
@Injectable()
export class StoreService {
  private seq = 0;
  readonly diagnoses = new Map<string, Diagnosis>();
  readonly videos = new Map<string, VideoJob>();
  readonly signals: SignalItem[] = [];

  id(prefix: string): string {
    this.seq += 1;
    return `${prefix}_${Date.now().toString(36)}${this.seq.toString(36)}`;
  }

  now(): string {
    return new Date().toISOString();
  }
}

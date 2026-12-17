import { Injectable, NotFoundException } from '@nestjs/common';
import { buildKit, getPack, PLATFORMS } from '@pa/domain';
import type { Platform, PublishKit } from '@pa/domain';
import { StoreService } from '../store/store.service';

/**
 * 发布包：一条脚本 → 四个平台各自的文案。
 *
 * 服务端算，不落库：文案是脚本 + 承诺 + 城市的纯函数，
 * 存下来只会多一份会和脚本版本对不上的副本。
 */
@Injectable()
export class PublishService {
  constructor(private readonly store: StoreService) {}

  kits(scriptId: string, platforms?: Platform[]): { kits: PublishKit[]; scriptId: string } {
    const found = this.store.findScript(scriptId);
    if (!found) throw new NotFoundException('这条脚本不在了');

    const { diagnosis, script } = found;
    const pack = getPack(diagnosis.packId);
    const promise =
      diagnosis.promises.find((p) => p.id === script.promiseId) ?? diagnosis.promises[0] ?? null;
    const risk =
      diagnosis.risks.find((r) => r.id === promise?.riskId) ??
      [...diagnosis.risks].sort((a, b) => b.score - a.score)[0];

    const list = platforms?.length ? platforms : PLATFORMS.map((p) => p.key);

    return {
      scriptId,
      kits: list.map((platform) =>
        buildKit({
          platform,
          city: diagnosis.city || '本地',
          packId: pack.id,
          riskTitle: risk?.title ?? '客户最怕的那件事',
          type: script.type,
          hook: script.hook,
          body: script.body,
          cta: script.cta,
          promiseResult: promise?.result ?? '（承诺还没定稿）',
        }),
      ),
    };
  }
}

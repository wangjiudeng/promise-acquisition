import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Script, SignalItem, VideoEntry, VideoJob } from '@pa/domain';
import { classifySignal, summarizeSignals } from '@pa/domain';
import { VIDEO_PROVIDER } from '../providers/video.provider';
import type { VideoProvider } from '../providers/video.provider';
import { StoreService } from '../store/store.service';

export interface CreateVideoDto {
  scriptId: string;
  entry: VideoEntry;
  /** 真人出镜：30 秒自拍素材 id */
  selfieId?: string;
  /** 数字人：一张正面照或 1 秒视频 */
  portraitId?: string;
  sitePhotoIds?: string[];
}

export interface CreateSignalDto {
  scriptId: string;
  platform?: string;
  text: string;
}

@Injectable()
export class MediaService {
  constructor(
    private readonly store: StoreService,
    @Inject(VIDEO_PROVIDER) private readonly video: VideoProvider,
  ) {}

  private findScript(scriptId: string): { script: Script; diagnosisId: string } {
    for (const d of this.store.diagnoses.values()) {
      const script = d.scripts.find((s) => s.id === scriptId);
      if (script) return { script, diagnosisId: d.id };
    }
    throw new NotFoundException(`脚本不存在：${scriptId}`);
  }

  async createVideo(dto: CreateVideoDto) {
    const { script, diagnosisId } = this.findScript(dto.scriptId);

    if (dto.entry === 'real' && !dto.selfieId) {
      throw new BadRequestException(
        '真人出镜要先录一段 30 秒自拍：取你的音色（后面这些视频都用你的声音）、截片头那句开场、量你说话的节奏，录一次就够。',
      );
    }
    if (dto.entry === 'avatar' && !dto.portraitId) {
      throw new BadRequestException('数字人入口需要一张正面照，或者 1 秒的正面视频。');
    }

    const job: VideoJob = {
      id: this.store.id('vd'),
      scriptId: dto.scriptId,
      entry: dto.entry,
      provider: this.video.name,
      status: 'queued',
      progress: 0,
      createdAt: this.store.now(),
    };
    this.store.videos.set(job.id, job);

    try {
      await this.video.start({
        jobId: job.id,
        entry: dto.entry,
        hook: script.hook,
        body: script.body,
        cta: script.cta,
        materials: {
          selfie30s: dto.selfieId,
          portrait: dto.portraitId,
          sitePhotos: dto.sitePhotoIds,
        },
      });
      job.status = 'rendering';
    } catch (err) {
      job.status = 'failed';
      job.message = err instanceof Error ? err.message : String(err);
    }

    const diagnosis = this.store.diagnoses.get(diagnosisId);
    if (diagnosis && job.status !== 'failed') {
      diagnosis.step = 7;
    }

    return job;
  }

  async getVideo(id: string) {
    const job = this.store.videos.get(id);
    if (!job) throw new NotFoundException(`视频任务不存在：${id}`);

    if (job.status === 'rendering' || job.status === 'queued') {
      const next = await this.video.poll(job);
      if (next) {
        job.status = next.status;
        job.progress = next.progress;
        job.outputUrl = next.outputUrl ?? job.outputUrl;
        job.coverUrl = next.coverUrl ?? job.coverUrl;
        job.message = next.message ?? job.message;
      }
    }

    return job;
  }

  addSignal(dto: CreateSignalDto) {
    const text = (dto.text ?? '').trim();
    if (text.length < 2) throw new BadRequestException('信号文本太短');
    this.findScript(dto.scriptId);

    const signal = classifySignal(text);
    const item: SignalItem = {
      id: this.store.id('sg'),
      scriptId: dto.scriptId,
      platform: dto.platform ?? '未知',
      text,
      valid: signal.valid,
      kind: signal.kind,
    };
    this.store.signals.push(item);
    return item;
  }

  summary(scriptId?: string) {
    const items = scriptId
      ? this.store.signals.filter((s) => s.scriptId === scriptId)
      : this.store.signals;
    return { ...summarizeSignals(items), items };
  }
}

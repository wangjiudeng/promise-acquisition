import type { VideoJob } from '@pa/domain';
import type { CreateVideoInput, VideoProvider } from './video.provider';

/**
 * 假渲染器：只推进度，不出视频。
 *
 * 用来验证"素材采集 → 排队 → 完成 → 回填信号"这一段链路是否通畅。
 * 前端会看到明确的 mock 提示，不会把占位当成成片。
 */
export class MockVideoProvider implements VideoProvider {
  readonly name = 'mock';

  private readonly totalMs = 6000;

  async start(_input: CreateVideoInput): Promise<void> {
    // 真实实现里这里提交渲染任务；mock 什么都不做
  }

  async poll(job: VideoJob) {
    const elapsed = Date.now() - new Date(job.createdAt).getTime();
    const progress = Math.min(100, Math.round((elapsed / this.totalMs) * 100));

    if (progress < 100) {
      return { status: 'rendering' as const, progress, message: '正在合成（mock 进度）' };
    }

    return {
      status: 'done' as const,
      progress: 100,
      message: 'mock 模式：链路已跑通，没有产出真实视频。接上即梦后这里会返回可播放链接。',
    };
  }
}

/**
 * 即梦出片适配器骨架。
 *
 * 真实接入走火山引擎侧的视频生成能力，需要：AK/SK、已开通的服务 ID、
 * 以及一个公网可读的素材地址（用户上传的图要先落到对象存储）。
 * 配置齐了把 provider 换成这个即可，上层不用改。
 */
export class JimengVideoProvider implements VideoProvider {
  readonly name = 'jimeng';

  constructor(
    private readonly apiKey = process.env.JIMENG_API_KEY,
    private readonly endpoint = process.env.JIMENG_ENDPOINT,
  ) {}

  private ensureConfigured() {
    if (!this.apiKey || !this.endpoint) {
      throw new Error(
        '即梦未配置：缺少 JIMENG_API_KEY / JIMENG_ENDPOINT。先在 .env 里补齐，或把 VIDEO_PROVIDER 切回 mock。',
      );
    }
  }

  async start(_input: CreateVideoInput): Promise<void> {
    this.ensureConfigured();
    // TODO 接入真实接口：
    // 1. 素材上传到对象存储，拿到公网 URL
    // 2. 提交视频生成任务，记录 providerJobId
    // 3. poll 时按 providerJobId 查询进度
    throw new Error('即梦适配器尚未实现，先使用 mock');
  }

  async poll(job: VideoJob) {
    this.ensureConfigured();
    return {
      status: 'failed' as const,
      progress: job.progress,
      message: '即梦适配器尚未实现，先使用 mock',
    };
  }
}

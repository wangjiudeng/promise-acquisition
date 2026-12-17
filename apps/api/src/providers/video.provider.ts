import type { VideoEntry, VideoJob } from '@pa/domain';

export const VIDEO_PROVIDER = 'VIDEO_PROVIDER';

export interface CreateVideoInput {
  jobId: string;
  entry: VideoEntry;
  hook: string;
  body: string;
  cta: string;
  materials: {
    /** 真人入口：30 秒自拍，用来取音色、截片头、对齐字幕 */
    selfie30s?: string;
    /** 数字人入口：一张正面照或 1 秒视频 */
    portrait?: string;
    /** 工地实拍，用于 B-roll */
    sitePhotos?: string[];
  };
}

export interface VideoProvider {
  readonly name: string;
  start(input: CreateVideoInput): Promise<void>;
  poll(job: VideoJob): Promise<Pick<VideoJob, 'status' | 'progress' | 'outputUrl' | 'coverUrl' | 'message'>>;
}

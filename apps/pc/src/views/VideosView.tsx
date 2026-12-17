import { useState } from 'react';
import { Button } from '@pa/ui';
import type { Script, VideoJob } from '@pa/client';

export function VideosView({
  scripts,
  selected,
  jobs,
  busy,
  onProduce,
}: {
  scripts: Script[];
  selected: string[];
  jobs: VideoJob[];
  busy: boolean;
  onProduce: (entry: 'avatar' | 'real') => void;
}) {
  const [entry, setEntry] = useState<'avatar' | 'real'>('avatar');
  const byId = new Map(scripts.map((s) => [s.id, s]));
  const done = jobs.filter((j) => j.status === 'done').length;

  return (
    <div style={{ maxWidth: 1180, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="pc-panel">
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="pc-field" style={{ marginBottom: 0, width: 220 }}>
            <label>出片入口</label>
            <select className="pc-select" value={entry} onChange={(e) => setEntry(e.target.value as 'avatar' | 'real')}>
              <option value="avatar">数字人（一张正面照）</option>
              <option value="real">真人出镜（30 秒自拍）</option>
            </select>
          </div>

          <Button size="sm" disabled={busy || selected.length === 0} onClick={() => onProduce(entry)}>
            {busy ? '提交中…' : `为选中的 ${selected.length} 条批量出片`}
          </Button>

          <span className="pc-mini" style={{ marginLeft: 'auto' }}>
            已出 {jobs.length} 条 · 完成 {done} 条 · 当前渲染器：模拟
          </span>
        </div>

        <p className="pa-note" style={{ marginTop: 10 }}>
          PC 上出片用的是占位素材（数字人用 `pc-portrait`，真人用 `pc-selfie-30s`）。接即梦时把素材上传换成真实文件，这一屏的进度和批量逻辑不用动。
        </p>
      </div>

      {jobs.length === 0 ? (
        <div className="pc-empty">
          还没有在出片。回"脚本"勾几条，再来这里批量跑——一条一条点是最没效率的做法。
        </div>
      ) : (
        <div className="pc-panel">
          <div className="pc-job" style={{ borderBottom: '1px solid var(--line)', paddingBottom: 8 }}>
            <span className="pc-mini">脚本</span>
            <span className="pc-mini">进度</span>
            <span className="pc-mini" style={{ textAlign: 'right' }}>
              状态
            </span>
          </div>

          {jobs.map((j) => {
            const script = byId.get(j.scriptId);
            return (
              <div className="pc-job" key={j.id}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                    {script ? script.hook.slice(0, 34) : j.scriptId}
                  </div>
                  <div className="pc-mini">
                    {j.entry === 'avatar' ? '数字人' : '真人出镜'} · {j.provider}
                    {j.message ? ` · ${j.message}` : ''}
                  </div>
                </div>
                <div className="pa-bar">
                  <i style={{ width: `${j.progress}%` }} />
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span
                    className="pc-badge"
                    data-tone={j.status === 'done' ? 'ok' : j.status === 'failed' ? 'danger' : 'warn'}
                  >
                    {j.status === 'done' ? '完成' : j.status === 'failed' ? '失败' : `${j.progress}%`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Button, Card, Shell, Tag } from '@pa/ui';
import { api } from '../api';
import type { Script, VideoJob } from '../api';

/**
 * 批量出片：手机上勾几条，一次排进队列。
 *
 * 只走数字人入口——真人出镜是"本人对着镜头重录一遍"，天然一次一条，
 * 硬做成批量的结果是每条都拍得敷衍。
 */
export function Batch({
  scripts,
  onBack,
  onPublish,
}: {
  scripts: Script[];
  onBack: () => void;
  onPublish: (s: Script) => void;
}) {
  const [jobs, setJobs] = useState<VideoJob[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (scripts.length === 0) return;
    let alive = true;
    setBusy(true);
    (async () => {
      const made: VideoJob[] = [];
      for (const s of scripts) {
        try {
          made.push(await api.createVideo({ scriptId: s.id, entry: 'avatar', portraitId: 'portrait-demo' }));
        } catch (e) {
          if (alive) setErr(e instanceof Error ? e.message : String(e));
        }
      }
      if (!alive) return;
      setJobs(made);
      setBusy(false);
    })();
    return () => {
      alive = false;
    };
  }, [scripts]);

  // 轮询到全部结束
  useEffect(() => {
    const running = jobs.filter((j) => j.status === 'queued' || j.status === 'rendering');
    if (running.length === 0) return;
    const t = window.setTimeout(async () => {
      const next = await Promise.all(
        jobs.map(async (j) => {
          if (j.status === 'done' || j.status === 'failed') return j;
          try {
            return await api.video(j.id);
          } catch {
            return j;
          }
        }),
      );
      setJobs(next);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [jobs]);

  const done = jobs.filter((j) => j.status === 'done').length;

  return (
    <Shell
      step={8}
      total={9}
      title={`一起出 ${scripts.length} 条`}
      sub={busy ? '正在排队…' : `已完成 ${done} / ${jobs.length}`}
      onBack={onBack}
      footer={
        <Button
          disabled={busy || done === 0}
          onClick={() => {
            const first = scripts.find((s) => jobs.some((j) => j.scriptId === s.id && j.status === 'done'));
            if (first) onPublish(first);
          }}
        >
          去拿发布文案
        </Button>
      }
    >
      {err && <Card variant="accent">{err}</Card>}

      {jobs.map((j) => {
        const s = scripts.find((x) => x.id === j.scriptId);
        return (
          <Card key={j.id}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ flex: 1, fontWeight: 600 }}>{s?.hook ?? '这条脚本'}</div>
              <Tag tone={j.status === 'done' ? 'ok' : j.status === 'failed' ? 'danger' : 'warn'}>
                {j.status === 'done' ? '好了' : j.status === 'failed' ? '失败' : `${j.progress}%`}
              </Tag>
            </div>
            {j.message && <div className="pa-note" style={{ marginTop: 6 }}>{j.message}</div>}
            {s && (
              <Button
                size="sm"
                variant="ghost"
                style={{ marginTop: 8 }}
                onClick={() => onPublish(s)}
              >
                拿这条的发布文案
              </Button>
            )}
          </Card>
        );
      })}

      <p className="pa-note">
        批量只做数字人：真人出镜得你本人对镜头重录一遍，一次一条才拍得像人。
      </p>
    </Shell>
  );
}

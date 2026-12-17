import { useEffect, useRef, useState } from 'react';
import { Button, Card, Shell, Tag } from '@pa/ui';
import { api } from '../api';
import type { Script, SignalSummary, VideoJob } from '../api';

export function Produce({
  script,
  onBack,
  onNext,
}: {
  script: Script;
  onBack: () => void;
  onNext: () => void;
}) {
  const [entry, setEntry] = useState<'avatar' | 'real' | null>(null);
  const [portrait, setPortrait] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [job, setJob] = useState<VideoJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState(false);
  const [texts, setTexts] = useState<string[]>(['']);
  const [summary, setSummary] = useState<SignalSummary | null>(null);
  const timer = useRef<number | null>(null);

  // 30 秒自拍：只是让老板先练一遍节奏，不是真录制
  useEffect(() => {
    if (!recording) return;
    timer.current = window.setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= 30) {
          setRecording(false);
          return 30;
        }
        return s + 1;
      });
    }, 1000);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [recording]);

  // 轮询出片进度
  useEffect(() => {
    if (!job || job.status === 'done' || job.status === 'failed') return;
    const t = window.setTimeout(async () => {
      try {
        setJob(await api.video(job.id));
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    }, 1200);
    return () => window.clearTimeout(t);
  }, [job]);

  const start = async () => {
    if (!entry) return;
    setBusy(true);
    setErr(null);
    try {
      const created = await api.createVideo({
        scriptId: script.id,
        entry,
        portraitId: entry === 'avatar' ? (portrait ?? undefined) : undefined,
        selfieId: entry === 'real' ? (selfie ?? undefined) : undefined,
      });
      setJob(created);
      if (created.status === 'failed') setErr(created.message ?? '出片失败');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const addSignal = async (index: number) => {
    const text = (texts[index] ?? '').trim();
    if (text.length < 2) return;
    setBusy(true);
    try {
      await api.signal({ scriptId: script.id, text, platform: '抖音' });
      setTexts((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      setSummary(await api.signals(script.id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const canStart = entry === 'avatar' ? !!portrait : !!selfie;

  return (
    <Shell step={7} title="把它拍出来" sub={script.hook} onBack={onBack}>
      <Card variant="flat">
        <p className="pa-quote">{script.hook}</p>
      </Card>

      {!job ? (
        <>
          <div className="stack">
            <span className="pa-label">选一个入口</span>

            <button
              type="button"
              className="pa-card"
              onClick={() => setEntry('avatar')}
              style={{
                textAlign: 'left',
                font: 'inherit',
                cursor: 'pointer',
                borderColor: entry === 'avatar' ? 'var(--primary)' : 'var(--line)',
                background: entry === 'avatar' ? 'var(--primary-weak)' : '#fff',
              }}
            >
              <div className="row row--between" style={{ marginBottom: 4 }}>
                <b>数字人</b>
                <Tag>一张照片就够</Tag>
              </div>
              <p className="pa-note">不用出镜，不用化妆。形象是你授权的，声音可以是你自己的。</p>
            </button>

            <button
              type="button"
              className="pa-card"
              onClick={() => setEntry('real')}
              style={{
                textAlign: 'left',
                font: 'inherit',
                cursor: 'pointer',
                borderColor: entry === 'real' ? 'var(--primary)' : 'var(--line)',
                background: entry === 'real' ? 'var(--primary-weak)' : '#fff',
              }}
            >
              <div className="row row--between" style={{ marginBottom: 4 }}>
                <b>真人出镜</b>
                <Tag tone="ok">转化更好</Tag>
              </div>
              <p className="pa-note">先录一段 30 秒自拍，后面的视频不用再录。</p>
            </button>
          </div>

          {entry === 'avatar' ? (
            <Card>
              <span className="pa-label">上传一张正面照</span>
              <p className="pa-note" style={{ margin: '6px 0 10px' }}>
                光线均匀、别戴帽子、别用美颜。脸部占画面一半以上。
              </p>
              <label className="upload">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPortrait(e.target.files?.[0]?.name ?? 'portrait')}
                />
                {portrait ? `已选：${portrait}` : '点这里选照片'}
              </label>
            </Card>
          ) : null}

          {entry === 'real' ? (
            <Card>
              <span className="pa-label">先录 30 秒自拍</span>
              <p className="pa-body" style={{ margin: '6px 0 10px' }}>
                对着镜头说一段开场白就行。这 30 秒干三件事：
              </p>
              <ol className="pa-body" style={{ margin: '0 0 12px', paddingLeft: 18 }}>
                <li>取你的音色——后面十几条视频都用你的声音，不用再录</li>
                <li>截片头——你说话最有劲的那三秒，就是每条视频的开头</li>
                <li>量节奏——字幕什么时候出、说到哪该停，按你的语速对</li>
              </ol>

              <div className="row row--between" style={{ marginBottom: 10 }}>
                <span className="timer">{String(seconds).padStart(2, '0')}s</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSeconds(0);
                    setRecording(true);
                  }}
                  disabled={recording}
                >
                  {recording ? '正在计时…' : '先对着念一遍（计时 30 秒）'}
                </Button>
              </div>

              <label className="upload">
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setSelfie(e.target.files?.[0]?.name ?? 'selfie')}
                />
                {selfie ? `已选：${selfie}` : '点这里选这段自拍'}
              </label>
            </Card>
          ) : null}

          <Button disabled={!canStart || busy} onClick={start} style={{ width: '100%' }}>
            {busy ? '正在提交…' : '开始出片'}
          </Button>

          {err ? <div className="err">{err}</div> : null}

          <p className="pa-note">
            现在接的是模拟渲染器，不会真的出视频——先把流程走顺。接即梦之后这一屏不用改，只换后端那一个 provider。
          </p>
        </>
      ) : (
        <>
          <Card>
            <div className="row row--between" style={{ marginBottom: 10 }}>
              <span className="pa-label">
                {job.entry === 'avatar' ? '数字人' : '真人出镜'} · {job.provider}
              </span>
              <Tag tone={job.status === 'done' ? 'ok' : job.status === 'failed' ? 'danger' : 'warn'}>
                {job.status === 'done'
                  ? '完成'
                  : job.status === 'failed'
                    ? '失败'
                    : job.status === 'rendering'
                      ? '渲染中'
                      : '排队中'}
              </Tag>
            </div>
            <div className="pa-bar">
              <i style={{ width: `${job.progress}%` }} />
            </div>
            <p className="pa-note" style={{ marginTop: 8 }}>
              {job.progress}% {job.message ? `· ${job.message}` : ''}
            </p>
          </Card>

          {job.status === 'done' || job.status === 'failed' ? (
            <>
              <hr className="pa-hr" />
              <h2 className="pa-h2">出完之后，盯这一件事</h2>
              <p className="pa-body">
                把视频发出去，然后把评论里的话贴回来。有人问面积、问报价、问增项，才算信号；点赞和"讲得好"不算。
              </p>

              {texts.map((t, i) => (
                <Card key={i}>
                  <div className="row" style={{ gap: 8 }}>
                    <input
                      className="pa-input"
                      placeholder="贴一条评论原话"
                      value={t}
                      onChange={(e) =>
                        setTexts((prev) => {
                          const next = [...prev];
                          next[i] = e.target.value;
                          return next;
                        })
                      }
                    />
                    <Button size="sm" disabled={busy} onClick={() => addSignal(i)}>
                      记下
                    </Button>
                  </div>
                </Card>
              ))}

              <Button variant="ghost" onClick={() => setTexts((prev) => [...prev, ''])}>
                + 再加一条
              </Button>

              {summary ? (
                <Card variant="accent">
                  <div className="row row--between" style={{ marginBottom: 8 }}>
                    <b>信号盘</b>
                    <Tag tone={summary.amplify ? 'ok' : 'warn'}>
                      有效 {summary.valid} / {summary.total}
                    </Tag>
                  </div>
                  <p className="pa-body">{summary.advice}</p>
                  {Object.keys(summary.byKind).length ? (
                    <p className="pa-note" style={{ marginTop: 8 }}>
                      {Object.entries(summary.byKind)
                        .map(([k, v]) => `${k} ${v}`)
                        .join(' · ')}
                    </p>
                  ) : null}
                </Card>
              ) : null}

              <Button variant="ghost" onClick={() => setJob(null)}>
                换一条脚本再出一版
              </Button>

              <Button onClick={onNext}>发出去之后，有人来问就记下来</Button>

            </>
          ) : null}
        </>
      )}

      {/* 出片是最后一步，但发出去是在外面手动做的。
          他可能隔一天回来补线索，所以这个入口不能只挂在"生成成功"之后。 */}
      <Button variant="ghost" onClick={onNext}>
        视频已经发出去了？先记一条线索
      </Button>
    </Shell>
  );
}

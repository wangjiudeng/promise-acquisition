import { useEffect, useState } from 'react';
import { Button } from '@pa/ui';
import { api } from '@pa/client';
import type { Script, SignalSummary } from '@pa/client';

export function SignalsView({ scripts }: { scripts: Script[] }) {
  const [summary, setSummary] = useState<SignalSummary | null>(null);
  const [text, setText] = useState('');
  const [scriptId, setScriptId] = useState(scripts[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    try {
      setSummary(await api.signals());
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const add = async () => {
    if (!scriptId || text.trim().length < 2) return;
    setBusy(true);
    setErr(null);
    try {
      await api.signal({ scriptId, text: text.trim(), platform: '抖音' });
      setText('');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 1180, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="pc-panel">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 8 }}>
          <h2 className="pa-h2">信号盘</h2>
          <span className="pc-mini">播放量不算信号。问面积、问报价、问增项、要合同才算。</span>
        </div>

        <div style={{ display: 'flex', gap: 18, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div>
            <div className="pc-mini">有效信号</div>
            <div className="pc-score" style={{ color: (summary?.valid ?? 0) >= 3 ? 'var(--primary)' : 'var(--accent)' }}>
              {summary?.valid ?? 0}
            </div>
          </div>
          <div>
            <div className="pc-mini">总回填</div>
            <div className="pc-score" style={{ color: 'var(--ink-2)', fontSize: 26 }}>
              {summary?.total ?? 0}
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 260 }}>
            <span className="pc-badge" data-tone={summary?.amplify ? 'ok' : 'warn'}>
              {summary?.amplify ? '可以放大' : '还不够放大'}
            </span>
            <p className="pa-body" style={{ marginTop: 8, fontSize: 13 }}>
              {summary?.advice ?? '正在读取…'}
            </p>
          </div>
        </div>

        {summary && Object.keys(summary.byKind).length ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            {Object.entries(summary.byKind).map(([k, v]) => (
              <span key={k} className="pc-badge">
                {k} {v}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="pc-panel">
        <h3 className="pa-h3" style={{ marginBottom: 10 }}>
          回填一条评论
        </h3>
        <div style={{ display: 'flex', gap: 10 }}>
          <select
            className="pc-select"
            style={{ width: 280 }}
            value={scriptId}
            onChange={(e) => setScriptId(e.target.value)}
          >
            {scripts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.type} · {s.hook.slice(0, 20)}
              </option>
            ))}
          </select>
          <input
            className="pc-input"
            placeholder="贴评论原话，比如：你们这个 120 平含增项吗？"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add();
            }}
          />
          <Button size="sm" disabled={busy} onClick={add} style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
            记下
          </Button>
        </div>
        {err ? <div className="err" style={{ marginTop: 10 }}>{err}</div> : null}
      </div>

      <div className="pc-panel">
        <h3 className="pa-h3" style={{ marginBottom: 10 }}>
          最近回填
        </h3>
        {(summary?.items ?? []).length === 0 ? (
          <p className="pc-mini">还没有。视频发出去之后，把评论一条条贴回来——这一屏才是决定要不要加量的依据。</p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {(summary?.items ?? [])
              .slice()
              .reverse()
              .slice(0, 12)
              .map((s) => (
                <div key={s.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
                  <span className="pc-badge" data-tone={s.valid ? 'ok' : 'danger'}>
                    {s.valid ? s.kind : '不算'}
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{s.text}</span>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

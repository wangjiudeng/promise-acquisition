import { useState } from 'react';
import { Button, Card, Shell, Tag } from '@pa/ui';
import type { ContentType, Script } from '../api';

const TYPES: (ContentType | '全部')[] = ['全部', '观点', '案例', '流程', '答疑', '筛选'];

export function Scripts({
  scripts,
  busy,
  onProduce,
  onBatch,
  onBack,
  onRegenerate,
}: {
  scripts: Script[];
  busy: boolean;
  onProduce: (s: Script) => void;
  onBatch: (list: Script[]) => void;
  onBack: () => void;
  onRegenerate: () => void;
}) {
  const [tab, setTab] = useState<ContentType | '全部'>('全部');
  const [copied, setCopied] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const toggle = (id: string) =>
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const list = tab === '全部' ? scripts : scripts.filter((s) => s.type === tab);

  const copy = async (s: Script) => {
    const text = `${s.hook}\n\n${s.body}\n\n${s.cta}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(s.id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied('fail');
    }
  };

  return (
    <Shell
      step={6}
      title={`${scripts.length} 条，同一条承诺的 ${new Set(scripts.map((s) => s.type)).size} 种讲法`}
      sub="先发观点和答疑，别一上来就推案例。"
      onBack={onBack}
      footer={
        picked.length > 0 ? (
          <div style={{ display: 'flex', gap: 8, flex: 1 }}>
            <Button variant="ghost" onClick={() => setPicked([])}>
              清空
            </Button>
            <Button
              style={{ flex: 1 }}
              disabled={busy}
              onClick={() => onBatch(scripts.filter((s) => picked.includes(s.id)))}
            >
              一起出 {picked.length} 条
            </Button>
          </div>
        ) : (
          <Button variant="ghost" style={{ flex: 1 }} disabled={busy} onClick={onRegenerate}>
            {busy ? '重新生成中…' : '换一批说法'}
          </Button>
        )
      }
    >
      <div className="seg" style={{ overflowX: 'auto' }}>
        {TYPES.map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {copied === 'fail' ? <div className="pa-warnbox">当前浏览器不让复制，手动选中文本吧。</div> : null}

      {list.map((s) => (
        <Card key={s.id}>
          <div className="row row--between" style={{ marginBottom: 8 }}>
            <button
              type="button"
              className="chip"
              aria-pressed={picked.includes(s.id)}
              style={{ padding: '2px 10px', fontSize: 12 }}
              onClick={() => toggle(s.id)}
            >
              {picked.includes(s.id) ? '✓ 选中' : '选'}
            </button>
            <Tag tone="ok">{s.type}</Tag>
            <span className="pa-mono muted" style={{ fontSize: 12 }}>
              {s.hook.length + s.body.length + s.cta.length} 字
            </span>
          </div>

          <p style={{ margin: 0, fontWeight: 650, fontSize: 16, lineHeight: 1.45 }}>{s.hook}</p>
          <p className="pa-body" style={{ margin: '10px 0 0', whiteSpace: 'pre-wrap' }}>
            {s.body}
          </p>
          <p style={{ margin: '10px 0 0', color: 'var(--primary)', fontWeight: 600 }}>{s.cta}</p>

          {s.needsData ? (
            <div className="pa-warnbox" style={{ marginTop: 12 }}>
              这条缺东西：{s.needsData} 补上再发，否则是在编。
            </div>
          ) : null}

          <div className="row" style={{ marginTop: 12, gap: 10 }}>
            <Button variant="ghost" size="sm" onClick={() => copy(s)} style={{ flex: 1 }}>
              {copied === s.id ? '已复制' : '复制文案'}
            </Button>
            <Button size="sm" onClick={() => onProduce(s)} style={{ flex: 1 }}>
              用它出片
            </Button>
          </div>
        </Card>
      ))}

      <p className="pa-note">
        先发 3 到 5 条，盯的不是播放量，是有没有人问面积、问报价、问增项。没人问，别加量——回去改承诺。
      </p>
    </Shell>
  );
}

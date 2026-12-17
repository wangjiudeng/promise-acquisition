import { useState } from 'react';
import { Button } from '@pa/ui';
import type { ContentType, Script } from '@pa/client';

const TYPES: (ContentType | '全部')[] = ['全部', '观点', '案例', '流程', '答疑', '筛选'];

export function ScriptsView({
  scripts,
  selected,
  busy,
  onToggle,
  onSelectAll,
  onRegenerate,
  onProduce,
}: {
  scripts: Script[];
  selected: string[];
  busy: boolean;
  onToggle: (id: string) => void;
  onSelectAll: () => void;
  onRegenerate: () => void;
  onProduce: (s: Script) => void;
}) {
  const [tab, setTab] = useState<ContentType | '全部'>('全部');

  if (scripts.length === 0) {
    return <div className="pc-empty">还没有脚本。先在"承诺"里过完闸门，再生成。</div>;
  }

  const list = tab === '全部' ? scripts : scripts.filter((s) => s.type === tab);
  const missing = scripts.filter((s) => s.needsData).length;

  return (
    <div style={{ maxWidth: 1180 }}>
      <div className="pc-toolbar">
        <div className="seg" style={{ width: 360 }}>
          {TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>

        <span className="pc-mini">
          已选 {selected.length} / {scripts.length}
          {missing ? ` · ${missing} 条缺数据` : ''}
        </span>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <Button size="sm" variant="ghost" onClick={onSelectAll}>
            {selected.length === scripts.length ? '取消全选' : '全选'}
          </Button>
          <Button size="sm" variant="ghost" onClick={onRegenerate} disabled={busy}>
            重新生成
          </Button>
        </div>
      </div>

      <div className="pc-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="pc-table">
          <thead>
            <tr>
              <th style={{ width: 34 }} />
              <th style={{ width: 64 }}>类型</th>
              <th>钩子与正文</th>
              <th style={{ width: 150 }}>状态</th>
              <th style={{ width: 96 }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => {
              const on = selected.includes(s.id);
              return (
                <tr key={s.id}>
                  <td>
                    <input type="checkbox" checked={on} onChange={() => onToggle(s.id)} />
                  </td>
                  <td>
                    <span className="pc-badge" data-tone="ok">
                      {s.type}
                    </span>
                  </td>
                  <td>
                    <div className="hook">{s.hook}</div>
                    <div className="body" style={{ marginTop: 4 }}>
                      {s.body}
                    </div>
                    <div className="pc-mini" style={{ marginTop: 4 }}>
                      {s.cta}
                    </div>
                  </td>
                  <td>
                    {s.needsData ? (
                      <span className="pc-badge" data-tone="warn">
                        缺：{s.needsData.slice(0, 12)}…
                      </span>
                    ) : (
                      <span className="pc-badge" data-tone="ok">
                        可发
                      </span>
                    )}
                  </td>
                  <td>
                    <Button size="sm" variant="ghost" onClick={() => onProduce(s)}>
                      出片
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="pa-note" style={{ marginTop: 12 }}>
        缺数据的这几条先别发。案例类内容没有真实数字，就是编；客户一追问就崩，前面七步白做。
      </p>
    </div>
  );
}

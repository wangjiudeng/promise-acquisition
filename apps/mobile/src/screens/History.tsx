import { useEffect, useState } from 'react';
import { Button, Card, Shell, Tag } from '@pa/ui';
import { api } from '../api';
import type { DiagnosisSummary } from '../api';

/**
 * 我的单子：跨诊断的一个总入口。
 *
 * PC 上这是一整栏列表，手机上做成进来才看得见的一屏——
 * 反正中介一天也就两三个单子，不需要常驻。
 */
export function History({
  onOpen,
  onRestart,
  onBack,
}: {
  onOpen: (id: string) => void;
  onRestart: () => void;
  onBack: () => void;
}) {
  const [list, setList] = useState<DiagnosisSummary[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api
      .diagnoses()
      .then(setList)
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <Shell
      step={1}
      title="我的单子"
      sub="点一条接着干，不用从头再来"
      onBack={onBack}
      footer={<Button onClick={onRestart}>开新单</Button>}
    >
      {err && <Card variant="accent">{err}</Card>}

      {list.length === 0 && !err && <Card>还没有单子。回上一屏选个行业就能开始。</Card>}

      {list.map((d) => (
        <button
          key={d.id}
          type="button"
          className="pa-card"
          style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit' }}
          onClick={() => onOpen(d.id)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <b style={{ flex: 1 }}>
              {d.packName ?? '诊断'}·{d.city || '未填城市'}
            </b>
            <Tag tone={d.step >= 7 ? 'ok' : 'warn'}>第 {d.step} 步</Tag>
          </div>
          <div className="pa-note" style={{ marginTop: 6 }}>
            {d.topRisk ?? '还没走到看风险这步'}
          </div>
        </button>
      ))}
    </Shell>
  );
}

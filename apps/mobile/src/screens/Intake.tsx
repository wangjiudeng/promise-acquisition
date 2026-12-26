import { useState } from 'react';
import { Button, Card, Field, Shell, Tag } from '@pa/ui';
import type { Pack } from '../api';

const TICKETS = ['8-15 万', '15-25 万', '25-40 万', '40 万以上'];
const LEADS = ['抖音', '小红书', '视频号', '美团/点评', '老客户转介绍'];

export function Intake({
  packs,
  busy,
  historyCount,
  onSubmit,
  onAddIndustry,
  onEditPack,
  onCopyPack,
  onHistory,
}: {
  packs: Pack[];
  busy: boolean;
  historyCount?: number;
  onSubmit: (input: { industryId: string; city: string; ticket: string; lead: string }) => void;
  onAddIndustry: () => void;
  onEditPack: (id: string) => void;
  onCopyPack: (id: string) => void;
  onHistory: () => void;
}) {
  const [industryId, setIndustryId] = useState('');
  const [city, setCity] = useState('合肥');
  const [ticket, setTicket] = useState(TICKETS[1]);
  const [lead, setLead] = useState(LEADS[0]);

  const current = packs.find((p) => p.id === industryId) ?? packs[0];

  return (
    <Shell
      step={1}
      title="先选你在哪个行业"
      sub="换行业只是换一个包，流程完全一样。"
      footer={
        <Button
          style={{ flex: 1 }}
          disabled={busy || !current}
          onClick={() =>
            current && onSubmit({ industryId: current.id, city, ticket, lead })
          }
        >
          {busy ? '正在建诊断…' : '开始诊断'}
        </Button>
      }
    >
      <Card variant="accent">
        <h2 className="pa-h2" style={{ marginBottom: 6 }}>
          你不是缺流量，是缺一句敢兑现的话
        </h2>
        <p className="pa-body">
          客户想买，但不敢来找你。原因藏在你的聊天记录里。我们先把它挖出来，写成一条能写进合同的承诺，再围绕这条承诺出内容。
        </p>
      </Card>

      <div className="stack">
        <span className="pa-label">行业</span>
        {packs.map((p) => {
          const active = current?.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setIndustryId(p.id)}
              className="pa-card"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                borderColor: active ? 'var(--primary)' : 'var(--line)',
                background: active ? 'var(--primary-weak)' : '#fff',
                font: 'inherit',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 650 }}>{p.name}</div>
                <div className="pa-note">
                  {p.riskCount ?? '—'} 条常见风险理由 · {p.surveyCount ?? '—'} 题问卷
                </div>
              </div>
              <span
                role="button"
                tabIndex={0}
                className="chip"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (p.owner === 'user') onEditPack(p.id);
                  else onCopyPack(p.id);
                }}
              >
                {p.owner === 'user' ? '改' : '复制改'}
              </span>
              <Tag tone={p.status === 'ready' ? 'ok' : 'warn'}>
                {p.status === 'ready' ? '已校准' : '试跑中'}
              </Tag>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onAddIndustry}
          className="pa-card"
          style={{
            textAlign: 'left',
            cursor: 'pointer',
            borderStyle: 'dashed',
            font: 'inherit',
            color: 'var(--primary)',
            fontWeight: 650,
          }}
        >
          ＋ 添加行业
          <div className="pa-note" style={{ fontWeight: 400 }}>
            AI 先起草六条风险，你改完就能用
          </div>
        </button>
      </div>

      {historyCount ? (
        <Button variant="ghost" onClick={onHistory}>
          我的单子（{historyCount}）
        </Button>
      ) : null}

      <Field label="你在哪个城市">
        <input className="pa-input" value={city} onChange={(e) => setCity(e.target.value)} />
      </Field>

      <div className="stack">
        <span className="pa-label">客单价</span>
        <div className="chips">
          {TICKETS.map((t) => (
            <button
              key={t}
              type="button"
              className="chip"
              aria-pressed={ticket === t}
              onClick={() => setTicket(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="stack">
        <span className="pa-label">现在主要从哪获客</span>
        <div className="chips">
          {LEADS.map((l) => (
            <button
              key={l}
              type="button"
              className="chip"
              aria-pressed={lead === l}
              onClick={() => setLead(l)}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <p className="pa-note">
        这三项只用来校准判断，不对外。客单价决定了你能承诺多重的后果——八万的单子承诺赔五千是认真的，赔五万是吹的。
      </p>
    </Shell>
  );
}

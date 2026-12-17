import { useEffect, useState } from 'react';
import { Button, Card, Shell, Tag } from '@pa/ui';
import { api } from '../api';
import type { Lead, LeadStage, LeadSummary } from '../api';

const STAGES: LeadStage[] = ['咨询', '留资', '加微', '带看', '成交'];

/**
 * 第八步：线索台账。
 *
 * 放在出片后面，因为只有视频真发出去了才会有人来问。
 * 一屏能填完——中介是在带看路上记的，多一个下拉就少一条记录。
 */
export function Leads({ onBack, onRestart }: { onBack: () => void; onRestart: () => void }) {
  const [summary, setSummary] = useState<LeadSummary | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [question, setQuestion] = useState('');
  const [stage, setStage] = useState<LeadStage>('咨询');
  const [source, setSource] = useState('抖音');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    try {
      const [s, l] = await Promise.all([api.leadsSummary(), api.leads()]);
      setSummary(s);
      setLeads(l);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const add = async () => {
    if (question.trim().length < 2) return;
    setBusy(true);
    setErr(null);
    try {
      await api.createLead({ question: question.trim(), stage, source });
      setQuestion('');
      setStage('咨询');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const advance = async (lead: Lead) => {
    const order: LeadStage[] = ['咨询', '留资', '加微', '带看', '成交'];
    const i = order.indexOf(lead.stage);
    const next = order[Math.min(i + 1, order.length - 1)];
    if (next === lead.stage) return;
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, stage: next } : l)));
    try {
      await api.updateLead(lead.id, { stage: next });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      await load();
    }
  };

  return (
    <Shell step={8} total={8} title="有人来问了吗" sub="别写“有意向”，写他问的那句原话" onBack={onBack}>
      {summary ? (
        <Card variant="accent">
          <div className="row row--between" style={{ marginBottom: 8 }}>
            <b>这一轮走到了哪</b>
            <Tag tone={summary.byStage['成交'] > 0 ? 'ok' : 'warn'}>共 {summary.total} 条</Tag>
          </div>
          <p className="pa-body" style={{ fontSize: 15, letterSpacing: '.02em' }}>
            {STAGES.map((s) => `${s} ${summary.byStage[s] ?? 0}`).join(' · ')}
          </p>
          <p className="pa-note" style={{ marginTop: 8 }}>
            {summary.advice}
          </p>
        </Card>
      ) : null}

      <div className="stack">
        <span className="pa-label">记一条</span>
        <input
          className="pa-input"
          placeholder="客户问的原话"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <div className="chips">
          {STAGES.map((s) => (
            <button
              key={s}
              type="button"
              className={`chip${stage === s ? ' chip--on' : ''}`}
              onClick={() => setStage(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="chips">
          {['抖音', '小红书', '视频号', '朋友介绍'].map((s) => (
            <button
              key={s}
              type="button"
              className={`chip${source === s ? ' chip--on' : ''}`}
              onClick={() => setSource(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <Button disabled={busy || question.trim().length < 2} onClick={add}>
          {busy ? '记下中…' : '记下这条'}
        </Button>
      </div>

      {err ? <Card variant="flat">{err}</Card> : null}

      {leads.length ? (
        <div className="stack">
          <span className="pa-label">最近的（点一下往下一格推）</span>
          {leads.slice(0, 8).map((l) => (
            <button
              key={l.id}
              type="button"
              className="pa-card"
              onClick={() => advance(l)}
              style={{ textAlign: 'left', font: 'inherit', cursor: 'pointer' }}
            >
              <div className="row row--between" style={{ marginBottom: 4 }}>
                <Tag tone={l.stage === '成交' ? 'ok' : l.stage === '流失' ? 'danger' : undefined}>
                  {l.stage}
                </Tag>
                <span className="pa-note">{l.source}</span>
              </div>
              <p className="pa-body" style={{ fontSize: 14 }}>
                {l.question}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <Card variant="flat">
          <p className="pa-note">
            还没有。视频发出去之后，把私信、评论里问的话原样记进来——这是以后判断“要不要继续拍”的唯一依据。
          </p>
        </Card>
      )}

      <Button variant="ghost" onClick={onRestart}>
        再诊断一个客户
      </Button>
    </Shell>
  );
}

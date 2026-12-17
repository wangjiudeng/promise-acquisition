import { useEffect, useState } from 'react';
import { Button } from '@pa/ui';
import { api } from '@pa/client';
import type { Lead, LeadStage, LeadSummary, Script } from '@pa/client';

const STAGES: LeadStage[] = ['咨询', '留资', '加微', '带看', '成交', '流失'];

const TONE: Record<LeadStage, string> = {
  咨询: '',
  留资: 'ok',
  加微: 'ok',
  带看: 'ok',
  成交: 'ok',
  流失: 'danger',
};

/**
 * 线索台账：一屏回答两个问题——
 * 这条内容到底带没带来人，带来的人走到哪一步了。
 */
export function LeadsView({ scripts }: { scripts: Script[] }) {
  const [summary, setSummary] = useState<LeadSummary | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [question, setQuestion] = useState('');
  const [scriptId, setScriptId] = useState('');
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
      await api.createLead({
        question: question.trim(),
        scriptId: scriptId || undefined,
        stage,
        source,
      });
      setQuestion('');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const move = async (id: string, next: LeadStage) => {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, stage: next } : l)));
    try {
      await api.updateLead(id, { stage: next });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      await load();
    }
  };

  const remove = async (id: string) => {
    try {
      await api.removeLead(id);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const scriptName = (id?: string) => {
    const s = scripts.find((x) => x.id === id);
    return s ? `${s.type} · ${s.hook.slice(0, 16)}` : '（未挂脚本）';
  };

  return (
    <div style={{ maxWidth: 1180, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="pc-panel">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 10 }}>
          <h2 className="pa-h2">线索台账</h2>
          <span className="pc-mini">从"有人问"到"成交"。播放量不进这张表。</span>
        </div>

        <div style={{ display: 'flex', gap: 26, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          {STAGES.map((s) => (
            <div key={s}>
              <div className="pc-mini">{s}</div>
              <div
                className="pc-score"
                style={{
                  fontSize: 26,
                  color: s === '成交' ? 'var(--primary)' : s === '流失' ? 'var(--danger)' : 'var(--ink-2)',
                }}
              >
                {summary?.byStage?.[s] ?? 0}
              </div>
            </div>
          ))}
          <div style={{ borderLeft: '1px solid var(--line)', paddingLeft: 22 }}>
            <div className="pc-mini">留资率 / 带看率 / 成交率</div>
            <div style={{ fontSize: 15, color: 'var(--ink-2)', marginTop: 6 }}>
              {summary?.contactRate ?? 0}% · {summary?.visitRate ?? 0}% · {summary?.dealRate ?? 0}%
            </div>
          </div>
        </div>

        <p className="pa-body" style={{ marginTop: 12, fontSize: 13, color: 'var(--ink-2)' }}>
          {summary?.advice ?? '正在读取…'}
        </p>
      </div>

      <div className="pc-panel">
        <h3 className="pa-h3" style={{ marginBottom: 10 }}>
          哪条内容带来了人
        </h3>
        {(summary?.byScript ?? []).length === 0 ? (
          <p className="pc-mini">还没有挂脚本的线索。先在下面记一条。</p>
        ) : (
          <div style={{ display: 'grid', gap: 6 }}>
            {summary!.byScript.slice(0, 8).map((r) => (
              <div key={r.scriptId} style={{ display: 'flex', gap: 12, alignItems: 'baseline', fontSize: 13 }}>
                <span style={{ width: 300, color: 'var(--ink-2)' }}>{scriptName(r.scriptId)}</span>
                <span className="pc-badge">线索 {r.total}</span>
                <span className="pc-badge" data-tone={r.visits ? 'ok' : ''}>
                  带看 {r.visits}
                </span>
                <span className="pc-badge" data-tone={r.deals ? 'ok' : ''}>
                  成交 {r.deals}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pc-panel">
        <h3 className="pa-h3" style={{ marginBottom: 10 }}>
          记一条
        </h3>
        <div style={{ display: 'flex', gap: 10 }}>
          <select className="pc-select" style={{ width: 260 }} value={scriptId} onChange={(e) => setScriptId(e.target.value)}>
            <option value="">不挂脚本</option>
            {scripts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.type} · {s.hook.slice(0, 18)}
              </option>
            ))}
          </select>
          <input
            className="pc-input"
            placeholder="客户问的原话，比如：滨湖那套 89 平的税费大概多少"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add();
            }}
          />
          <select className="pc-select" style={{ width: 110 }} value={stage} onChange={(e) => setStage(e.target.value as LeadStage)}>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select className="pc-select" style={{ width: 120 }} value={source} onChange={(e) => setSource(e.target.value)}>
            {['抖音', '小红书', '视频号', '朋友介绍', '门店'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <Button size="sm" disabled={busy} onClick={add} style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
            记下
          </Button>
        </div>
        {err ? (
          <div className="err" style={{ marginTop: 10 }}>
            {err}
          </div>
        ) : null}
      </div>

      <div className="pc-panel">
        <h3 className="pa-h3" style={{ marginBottom: 10 }}>
          全部线索
        </h3>
        {leads.length === 0 ? (
          <p className="pc-mini">
            空的。等第一条评论进来，把原话贴到上面——写"有意向"没有用，写"滨湖 89 平税费多少"才有用。
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {leads.map((l) => (
              <div key={l.id} style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13 }}>
                <select
                  className="pc-select"
                  style={{ width: 90, flexShrink: 0 }}
                  value={l.stage}
                  onChange={(e) => move(l.id, e.target.value as LeadStage)}
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <span className="pc-badge" data-tone={TONE[l.stage]}>
                  {l.source ?? '未知来源'}
                </span>
                <span style={{ color: 'var(--ink)' }}>{l.question}</span>
                <span className="pc-mini" style={{ marginLeft: 'auto' }}>
                  {scriptName(l.scriptId)}
                </span>
                <button
                  className="pc-link"
                  style={{ color: 'var(--ink-3)', fontSize: 12 }}
                  onClick={() => remove(l.id)}
                  title="删掉这条"
                >
                  删除
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

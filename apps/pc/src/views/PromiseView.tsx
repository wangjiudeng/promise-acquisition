import { useEffect, useState } from 'react';
import { Button, Card, ScoreBar, Tag } from '@pa/ui';
import type { PromiseCard, Risk } from '@pa/client';

const FIELDS: { key: keyof PromiseCard; label: string; placeholder: string }[] = [
  { key: 'result', label: '承诺什么结果', placeholder: '签约后施工增项不超过合同金额的 5%' },
  {
    key: 'acceptance',
    label: '客户拿什么验收',
    placeholder: '开工前给逐项报价单，每个增项要客户签字才施工',
  },
  {
    key: 'boundary',
    label: '什么情况下不成立',
    placeholder: '客户主动改需求、新增项目；水电按实测但不超报价 10%',
  },
  { key: 'penalty', label: '没做到赔什么', placeholder: '超出 5% 的部分公司承担，从尾款扣' },
  {
    key: 'evidenceAnchor',
    label: '凭什么信你（证据锚点）',
    placeholder: '去年 37 户里 34 户结算没超 5%，报价单随时可看',
  },
];

const CONTRACTS = ['敢，马上能加', '要改一下才敢', '不敢'];
const COUNTS = ['3 个以上', '1 到 2 个', '想不起来'];

export function PromiseView({
  promise,
  risks,
  busy,
  onSave,
  onGate,
  onGenerate,
}: {
  promise: PromiseCard | null;
  risks: Risk[];
  busy: boolean;
  onSave: (patch: Partial<PromiseCard>) => void;
  onGate: (answers: { contract: string; penalty: string; count: string }) => void;
  onGenerate: () => void;
}) {
  const [draft, setDraft] = useState<PromiseCard | null>(promise);
  const [contract, setContract] = useState('敢，马上能加');
  const [penalty, setPenalty] = useState('超出部分从尾款扣');
  const [count, setCount] = useState('3 个以上');

  useEffect(() => setDraft(promise), [promise]);

  if (!promise || !draft) {
    return <div className="pc-empty">这条还没有承诺。手机端第 4 步选一条风险，就会生成草稿。</div>;
  }

  const risk = risks.find((r) => r.id === promise.riskId);
  const score = promise.score;
  const gate = promise.gate;

  const commit = (key: keyof PromiseCard) => {
    const value = String(draft[key] ?? '');
    if (value !== String(promise[key] ?? '')) onSave({ [key]: value } as Partial<PromiseCard>);
  };

  return (
    <div className="pc-two">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
        <div className="pc-panel">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 4 }}>
            <h2 className="pa-h2">承诺卡</h2>
            <span className="pc-mini">改完点别处自动重算，不通过就不让出内容</span>
          </div>

          {FIELDS.map((f) => (
            <div className="pc-field" key={f.key}>
              <label>
                <span>{f.label}</span>
                {!String(draft[f.key] ?? '').trim() ? (
                  <span className="pc-badge" data-tone="danger">
                    空
                  </span>
                ) : null}
              </label>
              <textarea
                className="pc-textarea"
                value={String(draft[f.key] ?? '')}
                placeholder={f.placeholder}
                onChange={(e) => setDraft((prev) => (prev ? { ...prev, [f.key]: e.target.value } : prev))}
                onBlur={() => commit(f.key)}
              />
            </div>
          ))}

          <div style={{ display: 'flex', gap: 10 }}>
            <Button size="sm" variant="ghost" onClick={() => setDraft(promise)}>
              撤销未保存的改动
            </Button>
            <Button size="sm" variant="ghost" onClick={() => FIELDS.forEach((f) => commit(f.key))}>
              立即保存并重算
            </Button>
          </div>
        </div>

        {risk ? (
          <div className="pc-panel">
            <h3 className="pa-h3" style={{ marginBottom: 10 }}>
              这条承诺是从哪来的
            </h3>
            <div className="pc-kv" style={{ marginBottom: 12 }}>
              <dt>他嘴上说</dt>
              <dd>{risk.say}</dd>
              <dt>表面理由</dt>
              <dd>{risk.surface}</dd>
              <dt>真正的损失</dt>
              <dd>{risk.fear}</dd>
              <dt>最坏的结果</dt>
              <dd>{risk.worst}</dd>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <span className={`pc-badge`} data-tone={risk.status === 'verified' ? 'ok' : 'warn'}>
                {risk.status === 'verified' ? '有聊天记录支撑' : '还只是假设'}
              </span>
              <span className="pc-badge">频次 {risk.freq}</span>
              <span className="pc-badge">影响 {risk.impact}/10</span>
            </div>

            {(risk.evidence ?? []).length ? (
              <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
                {(risk.evidence ?? []).map((e) => (
                  <p key={e.id} className="pa-quote" style={{ fontSize: 13 }}>
                    {e.quote}
                    <span className="pc-mini" style={{ display: 'block' }}>
                      {e.type}
                      {e.speaker ? ` · ${e.speaker}` : ''}
                    </span>
                  </p>
                ))}
              </div>
            ) : (
              <p className="pa-note" style={{ marginTop: 12 }}>
                没有原话。这条承诺现在只是话术，客户一问细节就露。
              </p>
            )}
          </div>
        ) : null}
      </div>

      <div className="pc-sticky">
        <Card variant="accent">
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <span className="pa-label">承诺强度</span>
            <span className="pc-score" style={{ color: (score?.total ?? 0) >= 70 ? 'var(--primary)' : 'var(--accent)' }}>
              {score?.total ?? 0}
            </span>
          </div>
          <div style={{ marginTop: 8 }}>
            <ScoreBar value={score?.total ?? 0} warn={(score?.total ?? 0) < 70} />
          </div>

          <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
            {(score?.dims ?? []).map((d) => (
              <div key={d.key}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 3 }}>
                  <span className="muted">{d.label}</span>
                  <span className="pa-mono muted">
                    {d.score}/{d.max}
                  </span>
                </div>
                <ScoreBar value={d.score} max={d.max} warn={d.score / d.max < 0.5} />
              </div>
            ))}
          </div>

          {score?.violations?.length ? (
            <div className="pa-warnbox" style={{ marginTop: 12 }}>
              {score.violations.map((v) => (
                <div key={v.rule + v.message} style={{ marginBottom: 3 }}>
                  <b>{v.rule}</b> · {v.message}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ marginTop: 12 }}>
              <Tag tone="ok">四要素齐了</Tag>
            </div>
          )}
        </Card>

        <div className="pc-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="pa-h3">闸门三问</h3>
            {gate ? (
              <span
                className="pc-badge"
                data-tone={gate.verdict === 'passed' ? 'ok' : gate.verdict === 'degraded' ? 'warn' : 'danger'}
              >
                {gate.verdict === 'passed' ? '通过' : gate.verdict === 'degraded' ? '降级' : '否决'}
              </span>
            ) : null}
          </div>

          <div className="pc-field" style={{ marginTop: 10 }}>
            <label>敢写进合同吗</label>
            <select className="pc-select" value={contract} onChange={(e) => setContract(e.target.value)}>
              {CONTRACTS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="pc-field">
            <label>没做到赔什么</label>
            <input className="pc-input" value={penalty} onChange={(e) => setPenalty(e.target.value)} />
          </div>

          <div className="pc-field">
            <label>上个月几个客户因此走掉</label>
            <select className="pc-select" value={count} onChange={(e) => setCount(e.target.value)}>
              {COUNTS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => onGate({ contract, penalty, count })}
            style={{ width: '100%' }}
          >
            重新判定
          </Button>

          {gate ? <p className="pa-note" style={{ marginTop: 10 }}>{gate.detail}</p> : null}
        </div>

        <Button disabled={busy} onClick={onGenerate} style={{ width: '100%' }}>
          {busy ? '生成中…' : '按这条承诺出 15 条脚本'}
        </Button>
      </div>
    </div>
  );
}

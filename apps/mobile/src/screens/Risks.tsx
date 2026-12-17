import { useState } from 'react';
import { Button, Card, ScoreBar, Shell, Tag } from '@pa/ui';
import type { Diagnosis, Risk } from '../api';

export function Risks({
  diag,
  risks,
  busy,
  onPick,
  onAddEvidence,
  onBack,
}: {
  diag: Diagnosis;
  risks: Risk[];
  busy: boolean;
  onPick: (risk: Risk) => void;
  onAddEvidence: () => void;
  onBack: () => void;
}) {
  const [open, setOpen] = useState<string | null>(risks[0]?.id ?? null);
  const verified = risks.filter((r) => r.status === 'verified').length;

  return (
    <Shell
      step={3}
      title="他们不掏钱，是因为在怕什么"
      sub={`${risks.length} 条可能的原因，${verified} 条有聊天记录撑着`}
      onBack={onBack}
      footer={
        <Button variant="ghost" style={{ flex: 1 }} onClick={onAddEvidence}>
          回去再贴几段聊天
        </Button>
      }
    >
      {verified === 0 ? (
        <div className="pa-warnbox">
          现在一条证据都没有，下面全是行业里最常见的猜测。可以往下走，但生成的内容会是空话——你连"有几个客户因为这个走掉"都答不上来。
        </div>
      ) : null}

      {risks.map((r, i) => {
        const isOpen = open === r.id;
        const quotes = r.evidence ?? [];
        return (
          <Card key={r.id} style={{ padding: 0, overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : r.id)}
              style={{
                width: '100%',
                textAlign: 'left',
                border: 0,
                background: 'transparent',
                padding: '14px 16px',
                font: 'inherit',
                cursor: 'pointer',
              }}
            >
              <div className="row row--between" style={{ marginBottom: 8 }}>
                <span className="pa-mono muted" style={{ fontSize: 13 }}>
                  #{i + 1}
                </span>
                <div className="row" style={{ gap: 6 }}>
                  <Tag tone={r.status === 'verified' ? 'ok' : 'warn'}>
                    {r.status === 'verified' ? `有 ${quotes.length} 条证据` : '还只是假设'}
                  </Tag>
                  <span className="pa-mono pa-sub">{r.score}</span>
                </div>
              </div>

              <h3 className="pa-h3" style={{ marginBottom: 6 }}>
                {r.title}
              </h3>

              <p className="pa-body" style={{ fontSize: 14 }}>
                {r.surface}
              </p>

              <div style={{ marginTop: 10 }}>
                <ScoreBar value={r.score} warn={r.status !== 'verified'} />
              </div>
            </button>

            {isOpen ? (
              <div style={{ padding: '0 16px 16px', borderTop: '1px solid var(--line)' }}>
                <dl style={{ margin: '14px 0 0', display: 'grid', gap: 10 }}>
                  <div>
                    <dt className="pa-label">他嘴上说</dt>
                    <dd className="pa-body" style={{ margin: 0 }}>
                      {r.say}
                    </dd>
                  </div>
                  <div>
                    <dt className="pa-label">他真正怕的损失</dt>
                    <dd className="pa-body" style={{ margin: 0 }}>
                      {r.fear}
                    </dd>
                  </div>
                  <div>
                    <dt className="pa-label">他脑子里最坏的结果</dt>
                    <dd className="pa-body" style={{ margin: 0 }}>
                      {r.worst}
                    </dd>
                  </div>
                </dl>

                {quotes.length > 0 ? (
                  <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
                    {quotes.map((e) => (
                      <p key={e.id} className="pa-quote">
                        {e.quote}
                        <span className="pa-note" style={{ display: 'block', marginTop: 2 }}>
                          {e.type}
                          {e.speaker ? ` · ${e.speaker}` : ''}
                        </span>
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="pa-note" style={{ marginTop: 12 }}>
                    没有原话。这条先记着，别拿它写承诺。
                  </p>
                )}

                {r.packRiskId ? (
                  <div style={{ marginTop: 16 }}>
                    <Button disabled={busy} onClick={() => onPick(r)} style={{ width: '100%' }}>
                      就这条，写成承诺
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </Card>
        );
      })}

      <p className="pa-note">
        排序按"出现频次 × 损失大小"。带证据的会跳到前面——因为客户真的这么说，不是我们猜的。承诺只能从有证据的那条里长出来。
      </p>
    </Shell>
  );
}

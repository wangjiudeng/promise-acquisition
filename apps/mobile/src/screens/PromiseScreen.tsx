import { useEffect, useState } from 'react';
import { Button, Card, ScoreBar, Shell, Tag } from '@pa/ui';
import type { PromiseCard, Risk } from '../api';

const FIELDS: { key: keyof PromiseCard; label: string; placeholder: string; hint: string }[] = [
  {
    key: 'result',
    label: '承诺什么结果',
    placeholder: '签约后施工增项不超过合同金额的 5%',
    hint: '必须带数字和单位。没有数字的承诺，客户没法记，也没法验。',
  },
  {
    key: 'acceptance',
    label: '客户拿什么验收',
    placeholder: '开工前给你一份逐项报价单，每个增项要你签字才施工',
    hint: '写成一个动作：看什么、数什么、签什么。不能写"满意为止"。',
  },
  {
    key: 'boundary',
    label: '什么情况下这条不成立',
    placeholder: '你没有主动改需求、没有新增项目；水电按实测但不超过报价 10%',
    hint: '边界不是免责，是把话说清楚。边界越清楚，敢签的人越多。',
  },
  {
    key: 'penalty',
    label: '没做到，你赔什么',
    placeholder: '超出 5% 的部分公司承担，直接从尾款扣',
    hint: '必须是你现在就能执行的代价。写"负责到底"等于没写。',
  },
  {
    key: 'evidenceAnchor',
    label: '凭什么信你',
    placeholder: '去年 37 户里 34 户结算没超 5%，报价单可以拿给你看',
    hint: '案例、流程、数据、合同条款，四选一。这一格空着，内容只能发观点，不能发案例。',
  },
];

export function PromiseScreen({
  promise,
  risk,
  busy,
  onChange,
  onNext,
  onBack,
}: {
  promise: PromiseCard;
  risk: Risk | null;
  busy: boolean;
  onChange: (patch: Partial<PromiseCard>) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(promise);

  useEffect(() => setDraft(promise), [promise]);

  const commit = (key: keyof PromiseCard) => {
    const value = String(draft[key] ?? '');
    if (value !== String(promise[key] ?? '')) onChange({ [key]: value } as Partial<PromiseCard>);
  };

  const score = promise.score;
  const total = score?.total ?? 0;

  return (
    <Shell
      step={4}
      title="把它写成一句能签字的承诺"
      sub={risk ? `来自：${risk.title}` : undefined}
      onBack={onBack}
      footer={
        <Button style={{ flex: 1 }} disabled={busy} onClick={onNext}>
          拿它过三关
        </Button>
      }
    >
      <Card variant="accent">
        <div className="row row--between" style={{ marginBottom: 10 }}>
          <span className="pa-label">承诺强度</span>
          <span className="pa-mono" style={{ fontSize: 20, fontWeight: 700 }}>
            {total}
            <span className="muted" style={{ fontSize: 13 }}>
              {' '}
              / 100
            </span>
          </span>
        </div>
        <ScoreBar value={total} warn={total < 70} />
        <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
          {(score?.dims ?? []).map((d) => (
            <div key={d.key}>
              <div className="row row--between" style={{ fontSize: 12, marginBottom: 3 }}>
                <span className="muted">{d.label}</span>
                <span className="pa-mono muted">
                  {d.score}/{d.max}
                </span>
              </div>
              <ScoreBar value={d.score} max={d.max} warn={d.score / d.max < 0.5} />
            </div>
          ))}
        </div>
      </Card>

      {score?.violations?.length ? (
        <div className="pa-warnbox">
          {score.violations.map((v) => (
            <div key={v.rule + v.message} style={{ marginBottom: 4 }}>
              <b>{v.rule}</b> · {v.message}
            </div>
          ))}
        </div>
      ) : (
        <div className="row" style={{ gap: 8 }}>
          <Tag tone="ok">四要素齐了</Tag>
          <span className="pa-note">可以进闸门</span>
        </div>
      )}

      {FIELDS.map((f) => (
        <Card key={f.key}>
          <div className="row row--between" style={{ marginBottom: 6 }}>
            <span className="pa-label">{f.label}</span>
            {!String(draft[f.key] ?? '').trim() ? <Tag tone="danger">空着</Tag> : null}
          </div>
          <textarea
            className="pa-textarea"
            value={String(draft[f.key] ?? '')}
            placeholder={f.placeholder}
            onChange={(e) => setDraft((prev) => ({ ...prev, [f.key]: e.target.value }))}
            onBlur={() => commit(f.key)}
          />
          <p className="pa-note" style={{ marginTop: 6 }}>
            {f.hint}
          </p>
        </Card>
      ))}

      <p className="pa-note">
        改完点一下别处，分数会重算。规则很硬：出现"保证""绝不""满意为止""负责到底"，直接扣到底——这些话客户听了十年，一个字都不信。
      </p>
    </Shell>
  );
}

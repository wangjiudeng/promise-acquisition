import { useState } from 'react';
import { Button, Card, Shell } from '@pa/ui';
import type { Diagnosis } from '../api';

export function Survey({
  diag,
  busy,
  onSubmit,
  onBack,
}: {
  diag: Diagnosis;
  busy: boolean;
  onSubmit: (answers: Record<string, string>) => void;
  onBack: () => void;
}) {
  const questions = diag.pack.survey ?? [];
  const [answers, setAnswers] = useState<Record<string, string>>(diag.answers ?? {});

  const set = (id: string, value: string) => setAnswers((prev) => ({ ...prev, [id]: value }));
  const filled = questions.filter((q) => (answers[q.id] ?? '').trim().length > 1).length;

  return (
    <Shell
      step={2}
      title="先凭感觉答几句"
      sub="不需要准确，这一屏只是假设。下一步用聊天记录校正。"
      onBack={onBack}
      footer={
        <Button style={{ flex: 1 }} disabled={busy || filled < 3} onClick={() => onSubmit(answers)}>
          {filled < 3 ? `还差 ${3 - filled} 题` : busy ? '提交中…' : '下一步：看假设'}
        </Button>
      }
    >
      <Card variant="flat">
        <p className="pa-note">
          这些问题的答案会先变成"风险假设"，排序靠前不代表成立。真正的证据在聊天记录里——没有证据的假设，后面不允许拿去出内容。
        </p>
      </Card>

      {questions.map((q, i) => (
        <Card key={q.id}>
          <div className="row row--between" style={{ marginBottom: 8 }}>
            <span className="pa-h3">
              {i + 1}. {q.title}
            </span>
            {q.required ? <span className="pa-tag">必答</span> : null}
          </div>
          {q.hint ? <p className="pa-note" style={{ marginBottom: 8 }}>{q.hint}</p> : null}

          {q.type === 'choice' && q.options?.length ? (
            <div className="chips">
              {q.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className="chip"
                  aria-pressed={answers[q.id] === opt}
                  onClick={() => set(q.id, opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <textarea
              className="pa-textarea"
              placeholder="用你自己的话写，写成客户会说的那种话"
              value={answers[q.id] ?? ''}
              onChange={(e) => set(q.id, e.target.value)}
            />
          )}
        </Card>
      ))}

      <p className="pa-note">答得越具体，后面越省事。一句话也行，但别写"服务不好"这种谁都能套的话。</p>
    </Shell>
  );
}

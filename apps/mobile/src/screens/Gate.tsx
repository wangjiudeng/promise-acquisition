import { useState } from 'react';
import { Button, Card, Shell, Tag } from '@pa/ui';
import type { PromiseCard } from '../api';

const CONTRACTS = [
  { value: '敢，马上能加', label: '敢，今天就能加进合同' },
  { value: '要改一下才敢', label: '得改一改才敢写' },
  { value: '不敢', label: '不敢写进合同' },
];

const COUNTS = [
  { value: '3 个以上', label: '3 个以上' },
  { value: '1 到 2 个', label: '1 到 2 个' },
  { value: '想不起来', label: '想不起来' },
];

export function Gate({
  promise,
  busy,
  onSubmit,
  onNext,
  onBack,
  onBackToRisks,
}: {
  promise: PromiseCard;
  busy: boolean;
  onSubmit: (answers: { contract: string; penalty: string; count: string }) => void;
  onNext: () => void;
  onBack: () => void;
  onBackToRisks: () => void;
}) {
  const [contract, setContract] = useState('');
  const [penalty, setPenalty] = useState('');
  const [count, setCount] = useState('');

  const gate = promise.gate;

  if (gate) {
    const tone = gate.verdict === 'passed' ? 'ok' : gate.verdict === 'degraded' ? 'warn' : 'danger';
    return (
      <Shell
        step={5}
        title="三关结果"
        onBack={onBack}
        footer={
          gate.action === 'drop-or-validate' ? (
            <Button style={{ flex: 1 }} onClick={onBackToRisks}>
              回去换一条风险
            </Button>
          ) : (
            <Button style={{ flex: 1 }} disabled={busy} onClick={onNext}>
              {busy ? '正在生成…' : '出内容：15 条脚本'}
            </Button>
          )
        }
      >
        <Card variant={gate.verdict === 'rejected' ? 'flat' : 'accent'}>
          <div className="row" style={{ gap: 8, marginBottom: 10 }}>
            <Tag tone={tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'danger'}>
              {gate.verdict === 'passed' ? '通过' : gate.verdict === 'degraded' ? '降级' : '否决'}
            </Tag>
          </div>
          <h2 className="pa-h2" style={{ marginBottom: 8 }}>
            {gate.title}
          </h2>
          <p className="pa-body">{gate.detail}</p>
        </Card>

        <Card variant="flat">
          <p className="pa-note">
            这三关问的不是"你觉得好不好"，是三件能查证的事：敢不敢写进合同、愿不愿意赔、上个月有几个客户因为这个走掉。三件都硬，内容才有人问价。
          </p>
        </Card>

        {gate.action === 'narrow-scope' ? (
          <div className="pa-warnbox">
            建议先收窄范围再发：把承诺的适用条件写小一点（比如限定户型、限定档期），把赔的条件写死。收窄不丢人，兑现不了才丢人。
          </div>
        ) : null}
      </Shell>
    );
  }

  const ready = contract && penalty.trim().length > 1 && count;

  return (
    <Shell
      step={5}
      title="三关，别自己骗自己"
      sub="答完这三句，才知道这条承诺是真能兑现，还是嘴上痛快。"
      onBack={onBack}
      footer={
        <Button
          style={{ flex: 1 }}
          disabled={busy || !ready}
          onClick={() => onSubmit({ contract, penalty, count })}
        >
          {busy ? '正在判断…' : ready ? '看结果' : '三题都要答'}
        </Button>
      }
    >
      <Card>
        <span className="pa-label">这一关在问什么</span>
        <p className="pa-body" style={{ marginTop: 6 }}>
          客户不怕你说得好，怕的是你说完不算。所以只看一件事：你愿不愿意把它变成责任。
        </p>
      </Card>

      <Card>
        <span className="pa-h3">1. 这条你敢写进合同吗？</span>
        <div className="stack" style={{ marginTop: 10 }}>
          {CONTRACTS.map((c) => (
            <button
              key={c.value}
              type="button"
              className="chip"
              style={{ textAlign: 'left', borderRadius: 'var(--radius-m)', padding: '12px 14px' }}
              aria-pressed={contract === c.value}
              onClick={() => setContract(c.value)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <span className="pa-h3">2. 没做到，你愿意赔什么？</span>
        <p className="pa-note" style={{ margin: '6px 0 10px' }}>
          写具体动作：退多少、扣哪笔、免费重做哪一项。
        </p>
        <input
          className="pa-input"
          placeholder="比如：超出部分从尾款扣"
          value={penalty}
          onChange={(e) => setPenalty(e.target.value)}
        />
      </Card>

      <Card>
        <span className="pa-h3">3. 上个月有几个客户因为这个走掉？</span>
        <p className="pa-note" style={{ margin: '6px 0 10px' }}>
          想不起来就别编。这一题答不上来，说明这件事没那么重要，做了也没人看。
        </p>
        <div className="chips">
          {COUNTS.map((c) => (
            <button
              key={c.value}
              type="button"
              className="chip"
              aria-pressed={count === c.value}
              onClick={() => setCount(c.value)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </Card>
    </Shell>
  );
}

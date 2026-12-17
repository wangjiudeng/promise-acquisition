import { useState } from 'react';
import { Button, Card, Shell } from '@pa/ui';
import type { Diagnosis, EvidenceType } from '../api';

const GROUPS: { type: EvidenceType; hint: string; sample: string }[] = [
  {
    type: '未成交',
    hint: '聊了很久最后没签的那几句。这是最值钱的一类——他为什么不掏钱，全在这里。',
    sample: '你们这个报价八万，到时候结算会不会又变成十几万？',
  },
  {
    type: '已成交',
    hint: '客户最后为什么选你。别写"觉得我们专业"，抄他的原话。',
    sample: '我选你们就是因为报价单一项一项写着，心里有底。',
  },
  {
    type: '争议',
    hint: '吵起来、返工、投诉时说的话。这里藏着最狠的那句"早知道就不找你了"。',
    sample: '合同上没写增项怎么算，现在说必须加，我不认。',
  },
];

export function Evidence({
  diag,
  busy,
  onSubmit,
  onBack,
}: {
  diag: Diagnosis;
  busy: boolean;
  onSubmit: (items: { type: EvidenceType; text: string }[]) => void;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<EvidenceType>('未成交');
  const [drafts, setDrafts] = useState<Record<string, string[]>>({
    未成交: [''],
    已成交: [''],
    争议: [''],
  });

  const group = GROUPS.find((g) => g.type === tab)!;
  const list = drafts[tab] ?? [''];
  const total = Object.values(drafts).flat().filter((t) => t.trim().length > 3).length;

  const setAt = (i: number, value: string) =>
    setDrafts((prev) => {
      const next = [...(prev[tab] ?? [''])];
      next[i] = value;
      return { ...prev, [tab]: next };
    });

  const add = () =>
    setDrafts((prev) => ({ ...prev, [tab]: [...(prev[tab] ?? ['']), ''] }));

  const remove = (i: number) =>
    setDrafts((prev) => {
      const next = (prev[tab] ?? ['']).filter((_, idx) => idx !== i);
      return { ...prev, [tab]: next.length ? next : [''] };
    });

  const submit = () => {
    const items = GROUPS.flatMap((g) =>
      (drafts[g.type] ?? [])
        .map((text) => text.trim())
        .filter((text) => text.length > 3)
        .map((text) => ({ type: g.type, text })),
    );
    onSubmit(items);
  };

  return (
    <Shell
      step={3}
      title="把聊天记录丢进来"
      sub="一段一句，抄原话。不用整理，要的就是客户怎么说。"
      onBack={onBack}
      footer={
        <Button style={{ flex: 1 }} disabled={busy || total === 0} onClick={submit}>
          {busy ? '正在分析…' : total === 0 ? '至少贴一句' : `分析这 ${total} 段话`}
        </Button>
      }
    >
      <div className="seg">
        {GROUPS.map((g) => (
          <button key={g.type} type="button" aria-pressed={tab === g.type} onClick={() => setTab(g.type)}>
            {g.type}
            {(drafts[g.type] ?? []).filter((t) => t.trim().length > 3).length > 0
              ? ` · ${(drafts[g.type] ?? []).filter((t) => t.trim().length > 3).length}`
              : ''}
          </button>
        ))}
      </div>

      <Card variant="flat">
        <p className="pa-body">{group.hint}</p>
      </Card>

      {list.map((value, i) => (
        <Card key={i}>
          <div className="row row--between" style={{ marginBottom: 8 }}>
            <span className="pa-label">
              {group.type} · 第 {i + 1} 段
            </span>
            {list.length > 1 ? (
              <Button variant="text" size="sm" onClick={() => remove(i)}>
                删掉
              </Button>
            ) : null}
          </div>
          <textarea
            className="pa-textarea"
            placeholder={group.sample}
            value={value}
            onChange={(e) => setAt(i, e.target.value)}
          />
        </Card>
      ))}

      <Button variant="ghost" onClick={add}>
        + 再加一段
      </Button>

      <p className="pa-note">
        三类都要有。只有"未成交"，你会以为客户只是嫌贵；只有"已成交"，你会以为自己做对了所有事。三类凑齐，才看得见同一条理由。
      </p>
    </Shell>
  );
}

import { useEffect, useState } from 'react';
import { Button, Card, Field, Shell, Tag } from '@pa/ui';
import { api } from '../api';
import type { Pack, PackRisk, PackQuestion } from '../api';

/**
 * 加一个行业 = 让 AI 先起一套草稿，你再改。
 *
 * 顺序刻意是"先出草稿再让人改"，不是"先让人填六个表单"：
 * 中介不会凭空写出"客户真正担心什么"，但看一眼别人的草稿，他能立刻指出哪儿不对。
 */
export function NewPack({
  packId,
  busy,
  onSave,
  onBack,
}: {
  packId?: string;
  busy: boolean;
  onSave: (pack: Pack, start: boolean) => void;
  onBack: () => void;
}) {
  const [phase, setPhase] = useState<'ask' | 'edit'>(packId ? 'edit' : 'ask');
  const [industry, setIndustry] = useState('');
  const [scene, setScene] = useState('');
  const [pack, setPack] = useState<Pack | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [genBusy, setGenBusy] = useState(false);

  useEffect(() => {
    if (!packId) return;
    api
      .pack(packId)
      .then((p) => setPack(p))
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, [packId]);

  const generate = async () => {
    if (industry.trim().length < 2) {
      setErr('行业名至少两个字，比如"口腔""二手车""宠物殡葬"');
      return;
    }
    setGenBusy(true);
    setErr(null);
    try {
      const draft = await api.generatePack({ industry: industry.trim(), scene: scene.trim() });
      setPack(draft);
      setPhase('edit');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setGenBusy(false);
    }
  };

  const patchRisk = (i: number, patch: Partial<PackRisk>) => {
    if (!pack?.risks) return;
    const risks = pack.risks.map((r, idx) => (idx === i ? { ...r, ...patch } : r));
    setPack({ ...pack, risks });
  };

  const patchQuestion = (i: number, title: string) => {
    if (!pack?.survey) return;
    const survey = pack.survey.map((q, idx) => (idx === i ? { ...q, title } : q));
    setPack({ ...pack, survey });
  };

  const addRisk = () => {
    if (!pack) return;
    const next: PackRisk = {
      id: `r${(pack.risks?.length ?? 0) + 1}`,
      title: '（写一条客户真会担心的事）',
      say: '客户嘴上会怎么说',
      surface: '他给的理由',
      fear: '他真正怕的是什么，至少写六个字',
      worst: '最坏会变成什么样，至少写六个字',
      prior: { freq: 3, impact: 6 },
    };
    setPack({ ...pack, risks: [...(pack.risks ?? []), next] });
  };

  const save = async (start: boolean) => {
    if (!pack) return;
    setErr(null);
    try {
      const saved = pack.id ? await api.updatePack(pack.id, pack) : await api.createPack(pack);
      onSave(saved, start);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  if (phase === 'ask') {
    return (
      <Shell
        step={1}
        title="加一个行业"
        sub="说个行业名，AI 先起一套草稿：六条客户不敢来的理由 + 六题问卷。你改完才算数。"
        onBack={onBack}
        footer={
          <Button style={{ flex: 1 }} disabled={genBusy || busy} onClick={generate}>
            {genBusy ? '正在起草…' : '让 AI 起草一套'}
          </Button>
        }
      >
        {err && <Card variant="accent">{err}</Card>}

        <Field label="行业名" hint="写客户听得懂的词，别写行业术语">
          <input
            className="pa-input"
            placeholder="例如：口腔、二手车、宠物殡葬、钢琴陪练"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
          />
        </Field>

        <Field label="你卖什么、卖给谁（可选）" hint="越具体，草稿越像你们行业的话">
          <textarea
            className="pa-textarea"
            placeholder="例如：给 30-45 岁家长做青少年牙齿矫正，客单价两万左右"
            value={scene}
            onChange={(e) => setScene(e.target.value)}
          />
        </Field>

        <p className="pa-note">
          草稿里六条风险都属同一族：加钱、缩水、失联、乱推、甩锅、瞒关键信息。行业变了，说法和钱的名目变，结构不变——这就是它能被校验、能被回测的原因。
        </p>
      </Shell>
    );
  }

  return (
    <Shell
      step={1}
      title={pack?.name ? `${pack.name}·改包` : '改包'}
      sub="这些字会直接进诊断和内容。写虚了，后面全是空话。"
      onBack={onBack}
      footer={
        <div style={{ display: 'grid', gap: 8 }}>
          <Button disabled={busy} onClick={() => save(true)}>
            保存，并用它开始诊断
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => save(false)}>
            只保存
          </Button>
        </div>
      }
    >
      {err && <Card variant="accent">{err}</Card>}

      <Card variant="accent">
        <b>这是 AI 草稿。</b>
        <div style={{ marginTop: 6, color: 'var(--ink-2)' }}>
          先看"真正怕什么"和"最坏结果"两栏——这两栏不对，整条风险就是废话。改完再存。
        </div>
      </Card>

      <Field label="行业包名字">
        <input
          className="pa-input"
          value={pack?.name ?? ''}
          onChange={(e) => pack && setPack({ ...pack, name: e.target.value })}
        />
      </Field>

      <div className="stack">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="pa-label">客户不敢来的 6 条理由</span>
          <Tag>{pack?.risks?.length ?? 0} 条</Tag>
        </div>

        {(pack?.risks ?? []).map((r, i) => (
          <Card key={r.id + i}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                className="pa-input"
                style={{ flex: 1, fontWeight: 600 }}
                value={r.title}
                onChange={(e) => patchRisk(i, { title: e.target.value })}
              />
              <button
                type="button"
                className="chip"
                onClick={() =>
                  pack && setPack({ ...pack, risks: pack.risks?.filter((_, idx) => idx !== i) })
                }
              >
                删
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <label className="pa-note" style={{ flex: 1 }}>
                多见程度 {r.prior.freq}/5
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={r.prior.freq}
                  style={{ width: '100%' }}
                  onChange={(e) => patchRisk(i, { prior: { ...r.prior, freq: Number(e.target.value) } })}
                />
              </label>
              <label className="pa-note" style={{ flex: 1 }}>
                有多疼 {r.prior.impact}/10
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={r.prior.impact}
                  style={{ width: '100%' }}
                  onChange={(e) =>
                    patchRisk(i, { prior: { ...r.prior, impact: Number(e.target.value) } })
                  }
                />
              </label>
            </div>

            <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
              <Field label="客户嘴上说">
                <input
                  className="pa-input"
                  value={r.say}
                  onChange={(e) => patchRisk(i, { say: e.target.value })}
                />
              </Field>
              <Field label="表面理由">
                <input
                  className="pa-input"
                  value={r.surface}
                  onChange={(e) => patchRisk(i, { surface: e.target.value })}
                />
              </Field>
              <Field label="真正怕什么" hint="至少 6 字，要能让人点头">
                <textarea
                  className="pa-textarea"
                  value={r.fear}
                  onChange={(e) => patchRisk(i, { fear: e.target.value })}
                />
              </Field>
              <Field label="最坏变成什么样" hint="客户能想象出来的画面">
                <textarea
                  className="pa-textarea"
                  value={r.worst}
                  onChange={(e) => patchRisk(i, { worst: e.target.value })}
                />
              </Field>
            </div>
          </Card>
        ))}

        <Button variant="ghost" onClick={addRisk}>
          + 再加一条风险
        </Button>
      </div>

      <div className="stack">
        <span className="pa-label">问卷</span>
        {(pack?.survey ?? []).map((q: PackQuestion, i: number) => (
          <Card key={q.id + i}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="pa-input"
                value={q.title}
                onChange={(e) => patchQuestion(i, e.target.value)}
              />
              <button
                type="button"
                className="chip"
                onClick={() =>
                  pack && setPack({ ...pack, survey: pack.survey?.filter((_, idx) => idx !== i) })
                }
              >
                删
              </button>
            </div>
            {q.hint && <div className="pa-note" style={{ marginTop: 6 }}>{q.hint}</div>}
          </Card>
        ))}
      </div>

      <p className="pa-note">
        保存时会做体检：四层不能空、"真正担心"至少 6 字、至少 4 题、每条风险都要有权重。不过关就不让存——一个什么都不拦的包，等于把产品关掉。
      </p>
    </Shell>
  );
}

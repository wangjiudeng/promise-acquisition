import { useEffect, useState } from 'react';
import { Button, Tag } from '@pa/ui';
import { api } from '@pa/client';
import type { Platform, PublishKit, Script } from '@pa/client';

const ORDER: Platform[] = ['douyin', 'xiaohongshu', 'shipinhao', 'kuaishou'];
const LABEL: Record<Platform, string> = {
  douyin: '抖音',
  xiaohongshu: '小红书',
  shipinhao: '视频号',
  kuaishou: '快手',
};

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  }
}

const pack = (k: PublishKit) =>
  [`【${k.platformName}】`, k.title, '', k.body, '', k.hashtags.join(' '), '', k.firstComment].join('\n');

/**
 * 发布 tab：同一条脚本，四个平台各一份。
 *
 * PC 上干两件手机上干不了的事：四列并排对一眼、一次性把四条全复制走。
 * 仍然不自动发布——平台没有开放接口，硬接就是封号。
 */
export function PublishView({ scripts }: { scripts: Script[] }) {
  const [scriptId, setScriptId] = useState<string>(scripts[0]?.id ?? '');
  const [kits, setKits] = useState<PublishKit[]>([]);
  const [platform, setPlatform] = useState<Platform>('douyin');
  const [side, setSide] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!scriptId) return;
    let alive = true;
    setBusy(true);
    setErr(null);
    api
      .publishKit(scriptId)
      .then((r) => alive && setKits(r.kits))
      .catch((e) => alive && setErr(e instanceof Error ? e.message : String(e)))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [scriptId]);

  if (scripts.length === 0) {
    return <div className="pc-empty">还没有脚本。先在"承诺"里过完闸门，再生成。</div>;
  }

  const grab = async (key: string, text: string) => {
    const ok = await copy(text);
    setCopied(ok ? key : null);
  };

  const one = kits.find((k) => k.platform === platform) ?? null;
  const script = scripts.find((s) => s.id === scriptId);

  return (
    <div style={{ maxWidth: 1240 }}>
      <div className="pc-toolbar">
        <select
          className="pa-input"
          style={{ width: 340, height: 38, fontSize: 14 }}
          value={scriptId}
          onChange={(e) => setScriptId(e.target.value)}
        >
          {scripts.map((s) => (
            <option key={s.id} value={s.id}>
              {s.type}·{s.hook.slice(0, 26)}
            </option>
          ))}
        </select>

        <div className="seg" style={{ width: 288, marginLeft: 12, opacity: side ? 0.45 : 1 }}>
          {ORDER.map((p) => (
            <button key={p} type="button" aria-pressed={platform === p} onClick={() => setPlatform(p)}>
              {LABEL[p]}
            </button>
          ))}
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <Button size="sm" variant="ghost" onClick={() => setSide((v) => !v)}>
            {side ? '看单平台' : '四平台并排'}
          </Button>
          <Button size="sm" onClick={() => grab('all4', kits.map(pack).join('\n\n---\n\n'))}>
            {copied === 'all4' ? '四条已复制' : '四条一起复制'}
          </Button>
        </div>
      </div>

      {err ? <div className="pa-warnbox">{err}</div> : null}
      {busy && kits.length === 0 ? <div className="pc-mini">正在按各平台规矩改文案…</div> : null}

      {side ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          {kits.map((k) => (
            <div key={k.platform} className="pa-card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <b>{k.platformName}</b>
                {k.sanitized ? <Tag tone="danger">已改联系方式</Tag> : null}
              </div>
              <div style={{ fontWeight: 600, lineHeight: 1.5, marginBottom: 8 }}>{k.title}</div>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.75, color: 'var(--ink-2)' }}>
                {k.body}
              </div>
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--primary)' }}>{k.hashtags.join(' ')}</div>
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--ink-3)' }}>封面：{k.coverText}</div>
              <div style={{ marginTop: 10 }}>
                <Button size="sm" variant="ghost" onClick={() => grab(k.platform, pack(k))}>
                  {copied === k.platform ? '已复制' : '复制这条'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : one ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 16 }}>
          <div className="pa-card">
            <div className="pa-label">标题 · {one.title.length} 字 / 上限 {one.titleMax}</div>
            <div className="pa-h2" style={{ margin: '6px 0 10px' }}>{one.title}</div>
            <Button size="sm" variant="ghost" onClick={() => grab('title', one.title)}>
              {copied === 'title' ? '已复制' : '复制标题'}
            </Button>

            <hr className="pa-hr" />

            <div className="pa-label">正文</div>
            <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.9, margin: '8px 0 10px' }}>{one.body}</div>
            <Button size="sm" variant="ghost" onClick={() => grab('body', one.body)}>
              {copied === 'body' ? '已复制' : '复制正文'}
            </Button>
            <div className="pa-note" style={{ marginTop: 8 }}>{one.bodyHint}</div>

            <hr className="pa-hr" />

            <div className="pa-label">话题</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0 10px' }}>
              {one.hashtags.map((t) => (
                <Tag key={t}>{t}</Tag>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" variant="ghost" onClick={() => grab('tags', one.hashtags.join(' '))}>
                {copied === 'tags' ? '已复制' : '复制话题'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => grab('loc', one.location)}>
                {copied === 'loc' ? '已复制' : `定位：${one.location}`}
              </Button>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
            {one.sanitized ? (
              <div className="pa-warnbox">
                原文案里有微信/手机号，已经换成"评论区"。{LABEL[one.platform]} 对站外导流是直接处置，别贴回去。
              </div>
            ) : null}

            <div className="pa-card">
              <div className="pa-label">封面字</div>
              <div style={{ fontSize: 22, fontWeight: 700, margin: '8px 0 10px' }}>{one.coverText}</div>
              <Button size="sm" variant="ghost" onClick={() => grab('cover', one.coverText)}>
                {copied === 'cover' ? '已复制' : '复制封面字'}
              </Button>
            </div>

            <div className="pa-card">
              <div className="pa-label">首条评论</div>
              <div style={{ margin: '8px 0 10px', lineHeight: 1.7 }}>{one.firstComment}</div>
              <Button size="sm" variant="ghost" onClick={() => grab('c1', one.firstComment)}>
                {copied === 'c1' ? '已复制' : '复制首评'}
              </Button>
            </div>

            {one.warnings.length ? (
              <div className="pa-card" style={{ borderColor: '#e7cdbf' }}>
                <div className="pa-label">{LABEL[one.platform]}的红线</div>
                <ul style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.8, fontSize: 13 }}>
                  {one.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="pa-card">
              <div className="pa-label">发之前对一遍</div>
              <ul style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.9, fontSize: 13 }}>
                {one.checklist.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>

            {script?.needsData ? (
              <div className="pa-warnbox">这条脚本缺真实数据（{script.needsData}），发了就是编。</div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

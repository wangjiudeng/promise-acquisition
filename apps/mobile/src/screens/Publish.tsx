import { useEffect, useState } from 'react';
import { Button, Card, Shell, Tag } from '@pa/ui';
import { api } from '../api';
import type { Platform, PublishKit, Script } from '../api';

const PLATFORM_LABEL: Record<Platform, string> = {
  douyin: '抖音',
  xiaohongshu: '小红书',
  shipinhao: '视频号',
  kuaishou: '快手',
};

/** 复制：手机上 clipboard 常被 http 拦住，留一个兜底 */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  }
}

/**
 * 第九步：按平台出发布包。
 *
 * 不做自动发布——平台没有开放接口，硬做就是封号。
 * 做的是"选平台 → 复制 → 粘贴"，手机上一屏一条。
 */
export function Publish({
  script,
  onBack,
  onNext,
}: {
  script: Script;
  onBack: () => void;
  onNext: () => void;
}) {
  const [platform, setPlatform] = useState<Platform>('douyin');
  const [kits, setKits] = useState<PublishKit[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let alive = true;
    setBusy(true);
    api
      .publishKit(script.id)
      .then((r) => alive && setKits(r.kits))
      .catch((e) => alive && setErr(e instanceof Error ? e.message : String(e)))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [script.id]);

  const kit = kits.find((k) => k.platform === platform) ?? null;

  const grab = async (key: string, text: string) => {
    const ok = await copy(text);
    setDone((d) => ({ ...d, [key]: ok }));
  };

  const all = kit
    ? [kit.title, '', kit.body, '', kit.hashtags.join(' '), '', kit.firstComment]
        .join('\n')
        .trim()
    : '';

  return (
    <Shell
      step={9}
      total={9}
      title="拿去发"
      sub={`${script.type}·按平台出文案，复制粘贴就行`}
      onBack={onBack}
      footer={
        <div style={{ display: 'grid', gap: 8 }}>
          <Button onClick={onNext}>发完了，回去记线索</Button>
          {kit && (
            <Button variant="ghost" onClick={() => grab('all', all)}>
              {done.all ? '整条已复制' : '整段一起复制'}
            </Button>
          )}
        </div>
      }
    >
      {err && <Card variant="accent">{err}</Card>}

      <div className="chips" style={{ marginBottom: 12 }}>
        {(Object.keys(PLATFORM_LABEL) as Platform[]).map((p) => (
          <button
            key={p}
            type="button"
            className="chip"
            aria-pressed={platform === p}
            disabled={busy}
            onClick={() => setPlatform(p)}
          >
            {PLATFORM_LABEL[p]}
            {done[p] ? ' ✓' : ''}
          </button>
        ))}
      </div>

      {busy && !kit && <Card>正在按 {PLATFORM_LABEL[platform]} 的规矩改文案…</Card>}

      {kit && (
        <>
          {kit.sanitized && (
            <Card variant="accent" style={{ marginBottom: 12 }}>
              <b>文案里有联系方式，已经换成"评论区"。</b>
              <div style={{ marginTop: 6, color: 'var(--ink-2)' }}>
                小红书留微信是最严的违规，抖音也限流。要让平台放你，就别在文案里放号。
              </div>
            </Card>
          )}

          <Card style={{ marginBottom: 12 }}>
            <div className="pa-label">
              标题 · {kit.title.length} 字，{kit.platformName}上限 {kit.titleMax}
            </div>
            <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.45, margin: '6px 0 10px' }}>
              {kit.title}
            </div>
            <Button size="sm" variant="ghost" onClick={() => grab('title', kit.title)}>
              {done.title ? '已复制' : '复制标题'}
            </Button>
            {kit.altTitles.length > 0 && (
              <div style={{ marginTop: 12, color: 'var(--ink-3)', fontSize: 13, lineHeight: 1.7 }}>
                备选：{kit.altTitles.join(' / ')}
              </div>
            )}
          </Card>

          <Card style={{ marginBottom: 12 }}>
            <div className="pa-label">正文</div>
            <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.75, margin: '8px 0 10px' }}>
              {kit.body}
            </div>
            <Button size="sm" variant="ghost" onClick={() => grab('body', kit.body)}>
              {done.body ? '已复制' : '复制正文'}
            </Button>
            <div className="pa-note" style={{ marginTop: 8 }}>{kit.bodyHint}</div>
          </Card>

          <Card style={{ marginBottom: 12 }}>
            <div className="pa-label">话题</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '8px 0 10px' }}>
              {kit.hashtags.map((t) => (
                <Tag key={t}>{t}</Tag>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" variant="ghost" onClick={() => grab('tags', kit.hashtags.join(' '))}>
                {done.tags ? '已复制' : '复制话题'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => grab('loc', kit.location)}>
                {done.loc ? '已复制' : `定位：${kit.location}`}
              </Button>
            </div>
          </Card>

          <Card style={{ marginBottom: 12 }}>
            <div className="pa-label">首条评论（自己先发，把想说的补完）</div>
            <div style={{ margin: '8px 0 10px', lineHeight: 1.7 }}>{kit.firstComment}</div>
            <Button size="sm" variant="ghost" onClick={() => grab('c1', kit.firstComment)}>
              {done.c1 ? '已复制' : '复制首评'}
            </Button>
          </Card>

          <Card style={{ marginBottom: 12 }}>
            <div className="pa-label">封面字</div>
            <div style={{ fontSize: 20, fontWeight: 700, margin: '8px 0 10px' }}>{kit.coverText}</div>
            <Button size="sm" variant="ghost" onClick={() => grab('cover', kit.coverText)}>
              {done.cover ? '已复制' : '复制封面字'}
            </Button>
          </Card>

          {kit.warnings.length > 0 && (
            <Card variant="accent" style={{ marginBottom: 12 }}>
              <b>{PLATFORM_LABEL[platform]}的红线</b>
              <ul style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.8 }}>
                {kit.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <div className="pa-label">发之前对一遍</div>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.9 }}>
              {kit.checklist.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </Shell>
  );
}

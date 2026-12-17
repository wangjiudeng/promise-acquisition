import { useCallback, useEffect, useState } from 'react';
import { Login } from '@pa/ui';
import { api, getUserId, restoreUser } from '@pa/client';
import type { Diagnosis, DiagnosisSummary, PromiseCard, Script, VideoJob } from '@pa/client';
import { PromiseView } from './views/PromiseView';
import { ScriptsView } from './views/ScriptsView';
import { VideosView } from './views/VideosView';
import { SignalsView } from './views/SignalsView';
import { LeadsView } from './views/LeadsView';
import { PublishView } from './views/PublishView';

type Tab = 'promise' | 'scripts' | 'videos' | 'publish' | 'signals' | 'leads';

const TABS: { key: Tab; label: string }[] = [
  { key: 'promise', label: '承诺' },
  { key: 'scripts', label: '脚本' },
  { key: 'videos', label: '出片' },
  { key: 'publish', label: '发布' },
  { key: 'signals', label: '信号' },
  { key: 'leads', label: '线索' },
];

export function App() {
  const [user, setUser] = useState<string>(() => restoreUser());
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [list, setList] = useState<DiagnosisSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [diag, setDiag] = useState<Diagnosis | null>(null);
  const [tab, setTab] = useState<Tab>('promise');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [jobs, setJobs] = useState<VideoJob[]>([]);

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const refreshList = useCallback(async () => {
    const l = await api.diagnoses();
    setList(l);
    setActiveId((prev) => prev ?? l[0]?.id ?? null);
  }, []);

  useEffect(() => {
    if (!user) return;
    run(refreshList);
  }, [run, refreshList, user]);

  useEffect(() => {
    if (!activeId) return;
    run(async () => {
      const d = await api.diagnosis(activeId);
      setDiag(d);
      setSelected(d.scripts.slice(0, 5).map((s) => s.id));
    });
  }, [activeId, run]);

  // 出片进度轮询：只轮询还在跑的
  useEffect(() => {
    const pending = jobs.filter((j) => j.status === 'queued' || j.status === 'rendering');
    if (pending.length === 0) return;
    const t = window.setTimeout(async () => {
      try {
        const next = await Promise.all(
          jobs.map((j) =>
            j.status === 'queued' || j.status === 'rendering' ? api.video(j.id) : Promise.resolve(j),
          ),
        );
        setJobs(next);
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    }, 1500);
    return () => window.clearTimeout(t);
  }, [jobs]);

  const promise: PromiseCard | null = diag?.promises[0] ?? null;

  const seed = () =>
    run(async () => {
      const res = await api.seedDemo();
      await refreshList();
      setActiveId(res.diagnosis.id);
      setTab('promise');
    });

  const savePromise = (patch: Partial<PromiseCard>) =>
    run(async () => {
      if (!promise) return;
      const res = await api.patchPromise(promise.id, patch);
      setDiag((prev) =>
        prev
          ? { ...prev, promises: prev.promises.map((p) => (p.id === res.promise.id ? res.promise : p)) }
          : prev,
      );
    });

  const gate = (answers: { contract: string; penalty: string; count: string }) =>
    run(async () => {
      if (!promise) return;
      const res = await api.gate(promise.id, answers);
      setDiag((prev) =>
        prev
          ? { ...prev, promises: prev.promises.map((p) => (p.id === res.promise.id ? res.promise : p)) }
          : prev,
      );
    });

  const generate = () =>
    run(async () => {
      if (!promise) return;
      const res = await api.generateScripts(promise.id);
      setDiag((prev) => (prev ? { ...prev, scripts: res.scripts } : prev));
      setSelected(res.scripts.slice(0, 5).map((s) => s.id));
      setTab('scripts');
    });

  const produce = (scripts: Script[], entry: 'avatar' | 'real') =>
    run(async () => {
      if (scripts.length === 0) return;
      const created: VideoJob[] = [];
      for (const s of scripts) {
        created.push(
          await api.createVideo({
            scriptId: s.id,
            entry,
            portraitId: entry === 'avatar' ? 'pc-portrait' : undefined,
            selfieId: entry === 'real' ? 'pc-selfie-30s' : undefined,
          }),
        );
      }
      setJobs((prev) => [...created, ...prev]);
      setTab('videos');
    });

  if (!user) {
    return (
      <Login
        brand="承诺获客 · 工作台"
        desc="手机出一条，这里出一批。先用邀请码进去。"
        busy={loginBusy}
        error={loginErr}
        onSubmit={async ({ code, name }) => {
          setLoginBusy(true);
          setLoginErr(null);
          try {
            await api.login(code, name);
            setUser(getUserId());
          } catch (e) {
            setLoginErr(e instanceof Error ? e.message : String(e));
          } finally {
            setLoginBusy(false);
          }
        }}
      />
    );
  }

  return (
    <div className="pc">
      <aside className="pc-rail">
        <div className="pc-brand">
          <h1>承诺获客 · 工作台</h1>
          <p>手机出一条，这里出一批</p>
        </div>

        <div className="pc-rail-tools">
          <button type="button" className="pa-btn pa-btn--ghost pa-btn--sm" onClick={seed} disabled={busy}>
            {busy ? '生成中…' : '造一条示例'}
          </button>
          <button
            type="button"
            className="pa-btn pa-btn--text pa-btn--sm"
            onClick={() => run(refreshList)}
          >
            刷新
          </button>
        </div>

        <div className="pc-list">
          {list.length === 0 ? (
            <p className="pc-mini" style={{ padding: 10, lineHeight: 1.7 }}>
              还没有单子。手机端新建一条，或者点上面的"造一条示例"看完整效果。
            </p>
          ) : null}

          {list.map((item) => (
            <button
              key={item.id}
              type="button"
              className="pc-item"
              aria-current={activeId === item.id}
              onClick={() => setActiveId(item.id)}
            >
              <span className="t">{item.topRisk || '还没分析出风险'}</span>
              <span className="m">
                <span>{item.packName}</span>
                <span>{item.city || '—'}</span>
                <span>{item.scripts} 条脚本</span>
              </span>
              <span className="m">
                <span className={`pc-badge`} data-tone={item.verifiedRisks > 0 ? 'ok' : 'warn'}>
                  {item.verifiedRisks} 条有证据
                </span>
                <span className="pc-badge">{item.promise ? `第 ${item.step} 步` : '待出承诺'}</span>
              </span>
            </button>
          ))}
        </div>
      </aside>

      <main className="pc-main">
        <header className="pc-top">
          <div>
            <div style={{ fontSize: 14, fontWeight: 650 }}>
              {diag ? `${diag.pack.name} · ${diag.city || '未填城市'}` : '选择左侧一条'}
            </div>
            <div className="pc-mini">
              {diag ? `客单价 ${diag.ticket || '—'} · 主渠道 ${diag.lead || '—'}` : ' '}
            </div>
          </div>

          <nav className="pc-tabs">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                className="pc-tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="pc-badge" data-tone={diag ? 'ok' : 'warn'}>
              {diag ? '已连接本地 API' : '无诊断'}
            </span>
            {err ? (
              <span className="pc-badge" data-tone="danger" onClick={() => setErr(null)}>
                {err.slice(0, 40)}
              </span>
            ) : null}
          </div>
        </header>

        <div className="pc-body">
          {!diag ? (
            <div className="pc-empty">左侧还没有单子。点"造一条示例"三秒看到全流程。</div>
          ) : null}

          {diag && tab === 'promise' ? (
            <PromiseView
              promise={promise}
              risks={diag.risks}
              busy={busy}
              onSave={savePromise}
              onGate={gate}
              onGenerate={generate}
            />
          ) : null}

          {diag && tab === 'scripts' ? (
            <ScriptsView
              scripts={diag.scripts}
              selected={selected}
              busy={busy}
              onToggle={(id) =>
                setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
              }
              onSelectAll={() =>
                setSelected((prev) => (prev.length === diag.scripts.length ? [] : diag.scripts.map((s) => s.id)))
              }
              onRegenerate={generate}
              onProduce={(s) => produce([s], 'avatar')}
            />
          ) : null}

          {diag && tab === 'videos' ? (
            <VideosView
              scripts={diag.scripts}
              selected={selected}
              jobs={jobs}
              busy={busy}
              onProduce={(entry) => produce(diag.scripts.filter((s) => selected.includes(s.id)), entry)}
            />
          ) : null}

          {diag && tab === 'publish' ? <PublishView scripts={diag.scripts} /> : null}

          {diag && tab === 'signals' ? <SignalsView scripts={diag.scripts} /> : null}
          {diag && tab === 'leads' ? <LeadsView scripts={diag.scripts} /> : null}
        </div>
      </main>
    </div>
  );
}

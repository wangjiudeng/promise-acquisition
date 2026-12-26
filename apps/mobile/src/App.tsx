import { useCallback, useEffect, useState } from 'react';
import { Login } from '@pa/ui';
import { api, getUserId, restoreUser } from './api';
import type { Diagnosis, DiagnosisSummary, Pack, PromiseCard, Risk, Script } from './api';
import { Intake } from './screens/Intake';
import { Survey } from './screens/Survey';
import { Evidence as EvidenceScreen } from './screens/Evidence';
import { Risks } from './screens/Risks';
import { PromiseScreen } from './screens/PromiseScreen';
import { Gate } from './screens/Gate';
import { Scripts } from './screens/Scripts';
import { Produce } from './screens/Produce';
import { Leads } from './screens/Leads';
import { Publish } from './screens/Publish';
import { NewPack } from './screens/NewPack';
import { History } from './screens/History';
import { Batch } from './screens/Batch';

type Stage =
  | 'intake'
  | 'newPack'
  | 'history'
  | 'survey'
  | 'evidence'
  | 'risks'
  | 'promise'
  | 'gate'
  | 'scripts'
  | 'batch'
  | 'produce'
  | 'publish'
  | 'leads';

export function App() {
  const [stage, setStage] = useState<Stage>('intake');
  const [user, setUser] = useState<string>(() => restoreUser());
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [packs, setPacks] = useState<Pack[]>([]);
  const [diag, setDiag] = useState<Diagnosis | null>(null);
  const [risk, setRisk] = useState<Risk | null>(null);
  const [promise, setPromise] = useState<PromiseCard | null>(null);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [script, setScript] = useState<Script | null>(null);
  const [risks, setRisks] = useState<Risk[]>([]);
  const [busy, setBusy] = useState(false);
  const [editPackId, setEditPackId] = useState<string | undefined>(undefined);
  const [history, setHistory] = useState<DiagnosisSummary[]>([]);
  const [batchList, setBatchList] = useState<Script[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api.packs().then(setPacks).catch((e) => setErr(String(e.message ?? e)));
    api.diagnoses().then(setHistory).catch(() => undefined);
  }, [user]);

  // 换屏回到顶部，否则新一屏会停在上一条的滚动位置
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage]);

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

  const create = (input: { industryId: string; city: string; ticket: string; lead: string }) =>
    run(async () => {
      const d = await api.createDiagnosis(input);
      setDiag(d);
      setStage('survey');
    });

  const savePack = (pack: Pack, start: boolean) =>
    run(async () => {
      const list = await api.packs();
      setPacks(list);
      if (!start) {
        setStage('intake');
        return;
      }
      const d = await api.createDiagnosis({
        industryId: pack.id,
        city: '合肥',
        ticket: '15-25 万',
        lead: '抖音',
      });
      setDiag(d);
      setHistory(await api.diagnoses().catch(() => history));
      setStage('survey');
    });

  const openDiagnosis = (id: string) =>
    run(async () => {
      const d = await api.diagnosis(id);
      setDiag(d);
      setScripts(d.scripts ?? []);
      const p = d.promises?.[0] ?? null;
      setPromise(p);
      setRisk(p ? (d.risks.find((r) => r.id === p.riskId) ?? null) : null);
      if ((d.scripts ?? []).length > 0) setStage('scripts');
      else if (p) setStage('promise');
      else if (Object.keys(d.answers ?? {}).length > 0) {
        setRisks(await api.risks(d.id));
        setStage('risks');
      } else setStage('survey');
    });

  const submitSurvey = (answers: Record<string, string>) =>
    run(async () => {
      if (!diag) return;
      const d = await api.survey(diag.id, answers);
      setDiag(d);
      const list = await api.risks(d.id);
      setRisks(list);
      setStage('risks');
    });

  const submitEvidence = (items: { type: '已成交' | '未成交' | '争议'; text: string }[]) =>
    run(async () => {
      if (!diag) return;
      const res = await api.evidence(diag.id, items);
      const analyzed = await api.analyze(res.diagnosis.id);
      setDiag(analyzed);
      const list = await api.risks(analyzed.id);
      setRisks(list);
      setStage('risks');
    });

  const pickRisk = (r: Risk) =>
    run(async () => {
      if (!diag) return;
      const p = await api.promise(diag.id, r.id);
      setRisk(r);
      setPromise(p);
      setStage('promise');
    });

  const updatePromise = (patch: Partial<PromiseCard>) =>
    run(async () => {
      if (!promise) return;
      const res = await api.patchPromise(promise.id, patch);
      setPromise(res.promise);
    });

  const submitGate = (answers: { contract: string; penalty: string; count: string }) =>
    run(async () => {
      if (!promise) return;
      const res = await api.gate(promise.id, answers);
      setPromise(res.promise);
      setStage('gate');
    });

  const generate = () =>
    run(async () => {
      if (!promise) return;
      const res = await api.generateScripts(promise.id);
      setScripts(res.scripts);
      setStage('scripts');
    });

  const startBatch = (list: Script[]) => {
    setBatchList(list);
    setStage('batch');
  };

  const startProduce = (s: Script) => {
    setScript(s);
    setStage('produce');
  };

  const back = {
    intake: () => setStage('intake'),
    survey: () => setStage('survey'),
    evidence: () => setStage('evidence'),
    risks: () => setStage('risks'),
    promise: () => setStage('promise'),
    gate: () => setStage('gate'),
    scripts: () => setStage('scripts'),
  };

  if (!user) {
    return (
      <Login
        brand="承诺获客"
        desc="把客户不敢来的那条理由，写成一句敢签字的承诺。"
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
    <div className="fade-in" key={stage}>
      {stage === 'intake' && (
        <Intake
          packs={packs}
          busy={busy}
          historyCount={history.length}
          onSubmit={create}
          onAddIndustry={() => {
            setEditPackId(undefined);
            setStage('newPack');
          }}
          onEditPack={(id) => {
            setEditPackId(id);
            setStage('newPack');
          }}
          onCopyPack={(id) =>
            run(async () => {
              const copy = await api.copyPack(id);
              setPacks(await api.packs());
              setEditPackId(copy.id);
              setStage('newPack');
            })
          }
          onHistory={() => setStage('history')}
        />
      )}

      {stage === 'newPack' && (
        <NewPack
          packId={editPackId}
          busy={busy}
          onSave={savePack}
          onBack={() => setStage('intake')}
        />
      )}

      {stage === 'history' && (
        <History
          onOpen={openDiagnosis}
          onRestart={() => setStage('intake')}
          onBack={() => setStage('intake')}
        />
      )}

      {stage === 'survey' && diag && (
        <Survey diag={diag} busy={busy} onSubmit={submitSurvey} onBack={() => setStage('intake')} />
      )}

      {stage === 'evidence' && diag && (
        <EvidenceScreen
          diag={diag}
          busy={busy}
          onSubmit={submitEvidence}
          onBack={() => setStage('risks')}
        />
      )}

      {stage === 'risks' && diag && (
        <Risks
          diag={diag}
          risks={risks}
          busy={busy}
          onPick={pickRisk}
          onAddEvidence={() => setStage('evidence')}
          onBack={() => setStage('survey')}
        />
      )}

      {stage === 'promise' && promise && (
        <PromiseScreen
          promise={promise}
          risk={risk}
          busy={busy}
          onChange={updatePromise}
          onNext={() => setStage('gate')}
          onBack={() => setStage('risks')}
        />
      )}

      {stage === 'gate' && promise && (
        <Gate
          promise={promise}
          busy={busy}
          onSubmit={submitGate}
          onNext={generate}
          onBack={() => setStage('promise')}
          onBackToRisks={() => setStage('risks')}
        />
      )}

      {stage === 'scripts' && promise && (
        <Scripts
          scripts={scripts}
          busy={busy}
          onProduce={startProduce}
          onBatch={startBatch}
          onBack={() => (promise ? setStage('gate') : setStage('intake'))}
          onRegenerate={generate}
        />
      )}

      {stage === 'batch' && (
        <Batch
          scripts={batchList}
          onBack={() => setStage('scripts')}
          onPublish={(s) => {
            setScript(s);
            setStage('publish');
          }}
        />
      )}

      {stage === 'produce' && script && (
        <Produce
          script={script}
          onBack={() => setStage('scripts')}
          onNext={() => setStage('publish')}
        />
      )}
      {stage === 'publish' && script && (
        <Publish
          script={script}
          onBack={() => setStage('produce')}
          onNext={() => setStage('leads')}
        />
      )}
      {stage === 'leads' && (
        <Leads onBack={() => setStage('publish')} onRestart={() => setStage('intake')} />
      )}

      {err ? (
        <div className="toast" role="alert" onClick={() => setErr(null)}>
          {err}
        </div>
      ) : null}
    </div>
  );
}

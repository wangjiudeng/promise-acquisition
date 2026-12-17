import React from 'react';

/* 两端共用的最小组件集。
   刻意不做复杂封装：业务差异留在各自 app 里，统一的是骨架与观感。 */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'text';
  size?: 'md' | 'sm';
};

export function Button({ variant = 'primary', size = 'md', className = '', ...rest }: ButtonProps) {
  const cls = [
    'pa-btn',
    `pa-btn--${variant}`,
    size === 'sm' ? 'pa-btn--sm' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return <button type="button" className={cls} {...rest} />;
}

export function Card({
  children,
  variant,
  className = '',
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { variant?: 'flat' | 'accent' }) {
  const cls = ['pa-card', variant ? `pa-card--${variant}` : '', className].filter(Boolean).join(' ');
  return (
    <div className={cls} {...rest}>
      {children}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="pa-field">
      <span className="pa-label">{label}</span>
      {children}
      {hint ? <span className="pa-note">{hint}</span> : null}
    </label>
  );
}

export function Tag({
  children,
  tone = 'muted',
}: {
  children: React.ReactNode;
  tone?: 'muted' | 'ok' | 'warn' | 'danger';
}) {
  return <span className={`pa-tag${tone === 'muted' ? '' : ` pa-tag--${tone}`}`}>{children}</span>;
}

export function Dots({ total, current }: { total: number; current: number }) {
  return (
    <div className="pa-dots" aria-label={`第 ${current} 步，共 ${total} 步`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`pa-dot${i + 1 < current ? ' pa-dot--done' : ''}${i + 1 === current ? ' pa-dot--now' : ''}`}
        />
      ))}
    </div>
  );
}

export function ScoreBar({ value, max = 100, warn = false }: { value: number; max?: number; warn?: boolean }) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className={`pa-bar${warn ? ' pa-bar--warn' : ''}`}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Shell({
  step,
  total = 7,
  title,
  sub,
  onBack,
  footer,
  children,
}: {
  step: number;
  total?: number;
  title: string;
  sub?: string;
  onBack?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        minHeight: '100%',
        display: 'flex',
        flexDirection: 'column',
        maxWidth: 560,
        margin: '0 auto',
        background: 'var(--paper)',
      }}
    >
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          background: 'var(--paper)',
          padding: '14px 20px 12px',
          borderBottom: '1px solid var(--line)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="返回"
              style={{
                border: 0,
                background: 'transparent',
                fontSize: 20,
                lineHeight: 1,
                padding: '2px 6px 2px 0',
                color: 'var(--ink-2)',
                cursor: 'pointer',
              }}
            >
              ‹
            </button>
          ) : null}
          <Dots total={total} current={step} />
          <span className="pa-sub" style={{ marginLeft: 'auto' }}>
            {step}/{total}
          </span>
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, letterSpacing: '-0.2px' }}>{title}</h1>
        {sub ? (
          <p className="pa-sub" style={{ marginTop: 4 }}>
            {sub}
          </p>
        ) : null}
      </header>

      <main
        style={{
          flex: 1,
          padding: '18px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          paddingBottom: footer ? 110 : 28,
        }}
      >
        {children}
      </main>

      {footer ? (
        <footer
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 10,
            background: 'linear-gradient(180deg, rgba(245,243,239,0), rgba(245,243,239,0.96) 26%)',
            padding: '12px 20px calc(14px + env(safe-area-inset-bottom))',
          }}
        >
          <div style={{ maxWidth: 560, margin: '0 auto', display: 'flex', gap: 10 }}>{footer}</div>
        </footer>
      ) : null}
    </div>
  );
}

/** 试用期入口：一个邀请码 + 一个称呼。不做注册、不做验证码。 */
export function Login({
  brand,
  desc,
  onSubmit,
  busy,
  error,
}: {
  brand: string;
  desc: string;
  onSubmit: (input: { code: string; name: string }) => void;
  busy?: boolean;
  error?: string | null;
}) {
  const [code, setCode] = React.useState('');
  const [name, setName] = React.useState('');

  return (
    <div
      style={{
        minHeight: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        background: 'var(--paper)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ marginBottom: 4 }}>
          <h1 className="pa-h1" style={{ marginBottom: 6 }}>
            {brand}
          </h1>
          <p className="pa-body">{desc}</p>
        </div>

        <Field label="邀请码">
          <input
            className="pa-input"
            value={code}
            placeholder="发起人给你的那串字"
            onChange={(e) => setCode(e.target.value)}
          />
        </Field>

        <Field label="怎么称呼你" hint="只显示在你自己这边，别人看不到。">
          <input
            className="pa-input"
            value={name}
            placeholder="比如：老周（装修）"
            onChange={(e) => setName(e.target.value)}
          />
        </Field>

        {error ? <div className="pa-warnbox">{error}</div> : null}

        <Button disabled={busy || !code.trim()} onClick={() => onSubmit({ code: code.trim(), name })}>
          {busy ? '进入中…' : '进去看看'}
        </Button>

        <p className="pa-note">
          你贴的聊天记录只有你自己能看见。试用期间数据存在这台服务器上，随时可以让我清掉。
        </p>
      </div>
    </div>
  );
}

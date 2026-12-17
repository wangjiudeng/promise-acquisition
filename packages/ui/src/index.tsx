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

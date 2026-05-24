'use client';

import { useEffect, useState } from 'react';
import type { DecisionItem } from '@ralph-director/shared';

interface Props {
  projectId: string;
  refreshKey: number;
  onResolved: () => void;
}

export function DecisionsPanel({ projectId, refreshKey, onResolved }: Props) {
  const [items, setItems] = useState<DecisionItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/decisions`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled) setItems(json.decisions ?? []);
      } catch {
        // ignore
      }
    };
    void tick();
    const t = setInterval(tick, 4000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [projectId, refreshKey]);

  async function decide(item: DecisionItem, chosen: string) {
    const key = `${item.planFile}#${item.decisionId}`;
    setBusyId(key);
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/decisions/${encodeURIComponent(item.decisionId)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ planFile: item.planFile, chosen }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'failed');
      onResolved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="rounded-lg border border-ralph-border bg-ralph-surface p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Human Decisions</h3>
        <span className="text-xs text-slate-400">{items.length} pending</span>
      </div>
      {error && <div className="mt-2 text-xs text-ralph-danger">{error}</div>}
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">未決定の人間判断はありません。</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((d) => {
            const key = `${d.planFile}#${d.decisionId}`;
            return (
              <li key={key} className="rounded-md border border-ralph-border bg-black/30 p-3">
                <div className="text-[11px] uppercase tracking-wider text-slate-500">
                  {d.decisionId} · {d.planFile}
                </div>
                <div className="mt-1 text-sm">{d.question}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {d.options.length > 0 ? (
                    d.options.map((opt) => (
                      <button
                        key={opt.key}
                        disabled={busyId === key}
                        onClick={() => decide(d, opt.key)}
                        className="rounded-md bg-ralph-accent/80 hover:bg-ralph-accent text-slate-950 px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                        title={opt.label}
                      >
                        {opt.key}: {truncate(opt.label, 40)}
                      </button>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">選択肢なし — plan を編集してください</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function truncate(s: string, n: number) {
  return s.length <= n ? s : s.slice(0, n - 1) + '…';
}

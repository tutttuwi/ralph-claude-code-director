'use client';

import { useEffect, useState } from 'react';

interface ErrorEntry {
  source: 'circuit' | 'stream' | 'diagnose';
  title: string;
  detail?: string;
  ts?: string;
}

export function ErrorPanel({ projectId, refreshKey }: { projectId: string; refreshKey: number }) {
  const [entries, setEntries] = useState<ErrorEntry[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/errors`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled) return;
        setEntries(json.entries ?? []);
        setUpdatedAt(new Date().toISOString());
      } catch {
        // ignore
      }
    };
    void tick();
    const t = setInterval(tick, 5000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [projectId, refreshKey]);

  return (
    <div className="rounded-lg border border-ralph-border bg-ralph-surface p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Errors & Diagnostics</h3>
        {updatedAt && (
          <span className="text-[10px] text-slate-500">
            updated {new Date(updatedAt).toLocaleTimeString()}
          </span>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">エラー兆候は検出されていません。</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {entries.map((e, i) => (
            <li key={i} className="rounded-md border border-ralph-danger/40 bg-ralph-danger/10 p-2">
              <div className="text-xs uppercase tracking-wider text-ralph-danger">{e.source}</div>
              <div className="text-sm font-medium">{e.title}</div>
              {e.detail && (
                <pre className="mt-1 text-[11px] whitespace-pre-wrap font-mono text-slate-300">
                  {e.detail}
                </pre>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

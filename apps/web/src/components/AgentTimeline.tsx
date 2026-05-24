'use client';

import { useEffect, useState } from 'react';

interface IterationRow {
  id: string;
  index: number;
  status: string;
  summary: string | null;
  tokensUsed: number | null;
  startedAt: string;
  finishedAt: string | null;
  isError: boolean;
}

interface SessionRow {
  id: string;
  status: string;
  loopCount: number;
  startedAt: string | null;
  endedAt: string | null;
  iterations: IterationRow[];
}

export function AgentTimeline({ projectId, refreshKey }: { projectId: string; refreshKey: number }) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/timeline`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled) setSessions(json.sessions ?? []);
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

  if (sessions.length === 0) {
    return (
      <div className="rounded-lg border border-ralph-border bg-ralph-surface p-3">
        <h3 className="text-sm font-semibold">Agent timeline</h3>
        <p className="mt-2 text-xs text-slate-500">まだセッションがありません。</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-ralph-border bg-ralph-surface p-3 space-y-3">
      <h3 className="text-sm font-semibold">Agent timeline</h3>
      {sessions.map((s) => (
        <div key={s.id} className="rounded-md border border-ralph-border bg-black/30 p-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono truncate">{s.id.slice(0, 12)}</span>
            <span>{s.status}</span>
          </div>
          <div className="mt-1 grid grid-cols-1 gap-1">
            {s.iterations.length === 0 ? (
              <span className="text-xs text-slate-500">no iterations recorded</span>
            ) : (
              s.iterations.slice(-30).map((it) => (
                <div
                  key={it.id}
                  className={`text-xs rounded px-2 py-1 border ${
                    it.isError
                      ? 'border-ralph-danger/40 bg-ralph-danger/10'
                      : 'border-ralph-border bg-black/20'
                  }`}
                >
                  <span className="font-mono mr-2">#{it.index}</span>
                  <span className="text-slate-300">{it.summary ?? it.status}</span>
                  {it.tokensUsed != null && (
                    <span className="ml-2 text-slate-500">{it.tokensUsed} tok</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

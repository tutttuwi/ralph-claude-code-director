'use client';

import { useEffect, useState } from 'react';

interface ReplayFile {
  name: string;
  size: number;
  mtime: string;
}

interface ReplayEvent {
  kind: string;
  message: string;
  toolName?: string;
  isError?: boolean;
}

export function ReplayPanel({ projectId }: { projectId: string }) {
  const [files, setFiles] = useState<ReplayFile[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [events, setEvents] = useState<ReplayEvent[]>([]);
  const [loadedSelection, setLoadedSelection] = useState<string | null>(null);

  const loading = selected !== null && loadedSelection !== selected;
  const displayEvents = selected ? events : [];

  useEffect(() => {
    fetch(`/api/projects/${projectId}/replay`)
      .then((r) => r.json())
      .then((j) => setFiles(j.files ?? []))
      .catch(() => setFiles([]));
  }, [projectId]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    fetch(`/api/projects/${projectId}/replay?file=${encodeURIComponent(selected)}`)
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled) setEvents(j.events ?? []);
      })
      .catch(() => {
        if (!cancelled) setEvents([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedSelection(selected);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, selected]);

  return (
    <div className="rounded-lg border border-ralph-border bg-ralph-surface p-3 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Replay</h3>
        <select
          value={selected ?? ''}
          onChange={(e) => setSelected(e.target.value || null)}
          className="bg-black/30 border border-ralph-border rounded px-2 py-1 text-xs"
        >
          <option value="">(select log)</option>
          {files
            .sort((a, b) => b.mtime.localeCompare(a.mtime))
            .map((f) => (
              <option key={f.name} value={f.name}>
                {f.name}
              </option>
            ))}
        </select>
      </div>
      {loading && <div className="text-xs text-slate-400">loading…</div>}
      {displayEvents.length > 0 && (
        <ol className="max-h-72 overflow-auto scrollbar-thin space-y-1 text-xs font-mono">
          {displayEvents.map((e, i) => (
            <li
              key={i}
              className={`rounded px-2 py-1 border ${
                e.isError
                  ? 'border-ralph-danger/40 bg-ralph-danger/10'
                  : 'border-ralph-border bg-black/20'
              }`}
            >
              <span className="text-slate-500 mr-2">{e.kind}</span>
              {e.toolName && <span className="text-ralph-accent mr-2">{e.toolName}</span>}
              <span className="text-slate-200">{truncate(e.message, 160)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function truncate(s: string, n: number) {
  if (!s) return '';
  return s.length <= n ? s : s.slice(0, n - 1) + '…';
}

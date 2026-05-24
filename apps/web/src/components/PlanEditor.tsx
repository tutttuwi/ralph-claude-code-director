'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false });

const QUICK_FILES = [
  '.ralph/fix_plan.md',
  '.ralph/backlog.md',
  '.ralph/PROMPT.md',
  '.ralph/AGENT.md',
];

export function PlanEditor({ projectId }: { projectId: string }) {
  const [path, setPath] = useState(QUICK_FILES[0]!);
  const [content, setContent] = useState('');
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadKey = `${projectId}:${path}`;
  const loading = loadedKey !== loadKey;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/projects/${projectId}/files?path=${encodeURIComponent(path)}`)
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        setContent(j.content ?? '');
      })
      .catch((err) => {
        if (!cancelled) setFeedback(`load failed: ${err.message}`);
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(loadKey);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, path, loadKey]);

  async function save() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/files`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path, content }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'failed');
      setFeedback('saved.');
    } catch (err) {
      setFeedback(`save failed: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-ralph-border bg-ralph-surface overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-ralph-border">
        <select
          value={path}
          onChange={(e) => {
            setPath(e.target.value);
            setFeedback(null);
          }}
          className="bg-black/30 border border-ralph-border rounded px-2 py-1 text-xs"
        >
          {QUICK_FILES.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <button
          onClick={save}
          disabled={busy || loading}
          className="ml-auto rounded-md bg-ralph-accent/90 hover:bg-ralph-accent text-slate-950 text-xs px-2.5 py-1 disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
        {feedback && <span className="text-xs text-slate-400">{feedback}</span>}
      </div>
      <div className="h-[420px]">
        {loading ? (
          <div className="p-4 text-sm text-slate-400">loading…</div>
        ) : (
          <MonacoEditor
            height="100%"
            language="markdown"
            theme="vs-dark"
            value={content}
            onChange={(v) => setContent(v ?? '')}
            options={{
              minimap: { enabled: false },
              wordWrap: 'on',
              fontSize: 13,
            }}
          />
        )}
      </div>
    </div>
  );
}

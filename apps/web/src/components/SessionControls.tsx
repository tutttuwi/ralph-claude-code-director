'use client';

import { useState } from 'react';

interface Props {
  projectId: string;
  activeSessionId: string | null;
  onSessionStarted: (sessionId: string) => void;
  onSessionStopped: () => void;
}

export function SessionControls({
  projectId,
  activeSessionId,
  onSessionStarted,
  onSessionStopped,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/sessions`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'failed');
      onSessionStarted(json.session.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    if (!activeSessionId) return;
    setBusy(true);
    setError(null);
    try {
      await fetch(`/api/sessions/${activeSessionId}`, { method: 'DELETE' });
      onSessionStopped();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {!activeSessionId ? (
        <button
          onClick={start}
          disabled={busy}
          className="rounded-md bg-ralph-ok/90 hover:bg-ralph-ok text-slate-950 px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {busy ? '起動中…' : 'Start Ralph'}
        </button>
      ) : (
        <button
          onClick={stop}
          disabled={busy}
          className="rounded-md bg-ralph-danger/90 hover:bg-ralph-danger text-slate-950 px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {busy ? '停止中…' : 'Stop'}
        </button>
      )}
      {error && <div className="text-sm text-ralph-danger">{error}</div>}
    </div>
  );
}

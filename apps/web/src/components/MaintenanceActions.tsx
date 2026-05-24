'use client';

import { useState } from 'react';

export function MaintenanceActions({ projectId }: { projectId: string }) {
  const [busy, setBusy] = useState<'rotate' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function rotate() {
    setBusy('rotate');
    setFeedback(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/logs/rotate`, { method: 'POST' });
      const json = await res.json();
      setFeedback(
        json.ok ? `rotated (exit ${json.exitCode ?? '?'})` : `failed: ${json.error ?? json.stderr ?? 'unknown'}`,
      );
    } catch (err) {
      setFeedback(`failed: ${(err as Error).message}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-lg border border-ralph-border bg-ralph-surface p-3 space-y-2">
      <h3 className="text-sm font-semibold">Maintenance</h3>
      <button
        onClick={rotate}
        disabled={busy === 'rotate'}
        className="rounded-md border border-ralph-border bg-black/30 hover:border-ralph-accent text-xs px-2.5 py-1.5 disabled:opacity-50"
      >
        {busy === 'rotate' ? 'Rotating…' : 'Rotate logs'}
      </button>
      {feedback && <div className="text-xs text-slate-400">{feedback}</div>}
    </div>
  );
}

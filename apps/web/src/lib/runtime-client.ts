const RUNTIME_BASE = process.env.RUNTIME_URL ?? 'http://127.0.0.1:4001';

interface RuntimeStartBody {
  projectId: string;
  sessionId: string;
  projectPath: string;
}

export async function startRuntimeSession(body: RuntimeStartBody) {
  const res = await fetch(`${RUNTIME_BASE}/sessions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; pid?: number };
  if (!res.ok || !json.ok) {
    throw new Error(json.error ?? `runtime error ${res.status}`);
  }
  return json;
}

export async function stopRuntimeSession(sessionId: string) {
  const res = await fetch(`${RUNTIME_BASE}/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`runtime stop failed: ${res.status}`);
  }
  return { ok: true };
}

export const RUNTIME_PUBLIC_URL =
  process.env.NEXT_PUBLIC_RUNTIME_URL ?? 'http://127.0.0.1:4001';

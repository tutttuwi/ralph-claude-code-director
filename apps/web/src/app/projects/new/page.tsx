'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function NewProjectPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [path, setPath] = useState('');
  const [templateKind, setTemplateKind] = useState<'none' | 'basic' | 'extended'>('extended');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, path, templateKind }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'failed');
      router.push(`/projects/${json.project.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-xl font-semibold">プロジェクトを追加</h1>
      <p className="text-sm text-slate-400">
        既存の Ralph 化済みリポジトリへの絶対パスを指定します。テンプレを選択すると、`.ralph/` がない場合に展開します (Phase 2 で有効化)。
      </p>
      <form onSubmit={onSubmit} className="space-y-3">
        <label className="block">
          <span className="text-sm">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 w-full rounded-md bg-ralph-surface border border-ralph-border px-3 py-2 outline-none focus:border-ralph-accent"
          />
        </label>
        <label className="block">
          <span className="text-sm">Absolute path</span>
          <input
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="/Users/me/dev/my-app"
            required
            className="mt-1 w-full rounded-md bg-ralph-surface border border-ralph-border px-3 py-2 outline-none focus:border-ralph-accent font-mono text-sm"
          />
        </label>
        <label className="block">
          <span className="text-sm">Template</span>
          <select
            value={templateKind}
            onChange={(e) => setTemplateKind(e.target.value as 'none' | 'basic' | 'extended')}
            className="mt-1 w-full rounded-md bg-ralph-surface border border-ralph-border px-3 py-2 outline-none focus:border-ralph-accent"
          >
            <option value="none">既存の .ralph をそのまま使う</option>
            <option value="basic">basic (PROMPT.md / AGENT.md / fix_plan.md)</option>
            <option value="extended">extended (scripts / docs / knowledge / plans)</option>
          </select>
        </label>
        {error && <div className="text-sm text-ralph-danger">{error}</div>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-ralph-accent text-slate-950 px-4 py-2 font-medium disabled:opacity-50"
        >
          {busy ? '登録中…' : '登録'}
        </button>
      </form>
    </div>
  );
}

import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function AuditPage() {
  const entries = await prisma.auditLog.findMany({
    orderBy: { ts: 'desc' },
    take: 200,
  });
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Audit log</h1>
      <div className="rounded-lg border border-ralph-border bg-ralph-surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-black/20 text-slate-300">
            <tr>
              <th className="text-left px-3 py-2">Timestamp</th>
              <th className="text-left px-3 py-2">Actor</th>
              <th className="text-left px-3 py-2">Action</th>
              <th className="text-left px-3 py-2">Target</th>
              <th className="text-left px-3 py-2">Payload</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-t border-ralph-border align-top">
                <td className="px-3 py-2 text-slate-400 whitespace-nowrap">{e.ts.toISOString()}</td>
                <td className="px-3 py-2 text-slate-400">{e.actor ?? '-'}</td>
                <td className="px-3 py-2 font-medium">{e.action}</td>
                <td className="px-3 py-2 text-slate-400">{e.target ?? '-'}</td>
                <td className="px-3 py-2 text-slate-400 font-mono text-xs">
                  {e.payload ? JSON.stringify(e.payload) : '-'}
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                  まだ監査ログはありません。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import Link from 'next/link';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function ProjectsPage() {
  const projects = await prisma.project.findMany({
    orderBy: { createdAt: 'desc' },
    include: { sessions: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Projects</h1>
        <Link
          href="/projects/new"
          className="rounded-md bg-ralph-accent/90 hover:bg-ralph-accent text-slate-950 px-3 py-1.5 text-sm font-medium"
        >
          + Add project
        </Link>
      </div>
      <div className="rounded-lg border border-ralph-border bg-ralph-surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-black/20 text-slate-300">
            <tr>
              <th className="text-left px-4 py-2">Name</th>
              <th className="text-left px-4 py-2">Path</th>
              <th className="text-left px-4 py-2">Template</th>
              <th className="text-left px-4 py-2">Last status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id} className="border-t border-ralph-border">
                <td className="px-4 py-2 font-medium">{p.name}</td>
                <td className="px-4 py-2 text-slate-400 truncate max-w-[420px]">{p.path}</td>
                <td className="px-4 py-2 text-slate-400">{p.templateKind}</td>
                <td className="px-4 py-2 text-slate-400">{p.sessions[0]?.status ?? '-'}</td>
                <td className="px-4 py-2 text-right">
                  <Link href={`/projects/${p.id}`} className="text-ralph-accent hover:underline">
                    Open →
                  </Link>
                </td>
              </tr>
            ))}
            {projects.length === 0 && (
              <tr>
                <td className="px-4 py-6 text-center text-slate-400" colSpan={5}>
                  まだプロジェクトがありません。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

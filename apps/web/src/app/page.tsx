import Link from 'next/link';
import { prisma } from '@/lib/db';

export default async function HomePage() {
  const projects = await prisma.project.findMany({
    orderBy: { createdAt: 'desc' },
    take: 8,
    include: { sessions: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold">Ralph Director</h1>
        <p className="text-slate-400 mt-1">
          ブラウザから Ralph 自律ループの起動・監視・人間判断 (decisions) の承認を行うコントロールプレーンです。
        </p>
      </section>

      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-lg font-medium">最近のプロジェクト</h2>
          <Link href="/projects" className="text-sm text-ralph-accent hover:underline">
            すべて見る →
          </Link>
        </div>
        {projects.length === 0 ? (
          <div className="rounded-lg border border-dashed border-ralph-border p-6 text-slate-400">
            まだプロジェクトが登録されていません。
            <Link href="/projects/new" className="ml-2 text-ralph-accent hover:underline">
              追加する
            </Link>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {projects.map((p) => (
              <li
                key={p.id}
                className="rounded-lg border border-ralph-border bg-ralph-surface p-4 hover:border-ralph-accent transition"
              >
                <Link href={`/projects/${p.id}`} className="block">
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs text-slate-400 mt-1 truncate">{p.path}</div>
                  <div className="text-xs text-slate-500 mt-2">
                    {p.sessions[0]?.status ? `last: ${p.sessions[0].status}` : '未起動'}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

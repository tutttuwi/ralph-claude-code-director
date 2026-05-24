'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { StatusCard } from '@/components/StatusCard';
import { SessionControls } from '@/components/SessionControls';
import { DecisionsPanel } from '@/components/DecisionsPanel';
import { ErrorPanel } from '@/components/ErrorPanel';
import { MaintenanceActions } from '@/components/MaintenanceActions';
import { PlanEditor } from '@/components/PlanEditor';
import { AgentTimeline } from '@/components/AgentTimeline';
import { ReplayPanel } from '@/components/ReplayPanel';

const TerminalPane = dynamic(
  () => import('@/components/TerminalPane').then((m) => m.TerminalPane),
  {
    ssr: false,
    loading: () => (
      <div className="h-[460px] animate-pulse rounded-lg border border-ralph-border bg-black/20" />
    ),
  },
);

interface Props {
  project: { id: string; name: string; path: string };
  initialSessionId: string | null;
  runtimeUrl: string;
}

export function ProjectDashboard({ project, initialSessionId, runtimeUrl }: Props) {
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{project.name}</h1>
          <p className="text-xs text-slate-400 font-mono mt-1">{project.path}</p>
        </div>
        <SessionControls
          projectId={project.id}
          activeSessionId={sessionId}
          onSessionStarted={(id) => {
            setSessionId(id);
            setRefreshKey((x) => x + 1);
          }}
          onSessionStopped={() => {
            setSessionId(null);
            setRefreshKey((x) => x + 1);
          }}
        />
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <TerminalPane
            sessionId={sessionId}
            runtimeUrl={runtimeUrl}
            onClosed={() => {
              setSessionId(null);
              setRefreshKey((x) => x + 1);
            }}
          />
          <ErrorPanel projectId={project.id} refreshKey={refreshKey} />
          <PlanEditor projectId={project.id} />
          <AgentTimeline projectId={project.id} refreshKey={refreshKey} />
        </div>
        <aside className="space-y-4">
          <StatusCard projectId={project.id} refreshKey={refreshKey} />
          <DecisionsPanel
            projectId={project.id}
            refreshKey={refreshKey}
            onResolved={() => setRefreshKey((x) => x + 1)}
          />
          <MaintenanceActions projectId={project.id} />
          <ReplayPanel projectId={project.id} />
        </aside>
      </div>
    </div>
  );
}

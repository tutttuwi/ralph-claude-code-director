'use client';

import { useEffect, useState } from 'react';
import type { RalphStatusJson } from '@ralph-director/shared';
import type { CircuitBreakerState } from '@ralph-director/ralph-protocol';

interface FixPlanSummary {
  total: number;
  done: number;
  inProgress: number;
  pending: number;
}

export interface ProjectState {
  status: RalphStatusJson | null;
  fixPlan: FixPlanSummary | null;
  circuit: CircuitBreakerState | null;
  decisionsCount: number;
}

export function StatusCard({ projectId, refreshKey }: { projectId: string; refreshKey: number }) {
  const [state, setState] = useState<ProjectState | null>(null);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/state`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled) return;
        setState({
          status: json.status,
          fixPlan: json.fixPlan,
          circuit: json.circuit,
          decisionsCount: Array.isArray(json.decisions) ? json.decisions.length : 0,
        });
      } catch {
        // ignore transient errors
      }
    };
    void tick();
    const interval = setInterval(tick, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [projectId, refreshKey]);

  return (
    <div className="grid grid-cols-2 gap-3">
      <Stat label="Loop" value={state?.status?.loop_count ?? '-'} />
      <Stat
        label="Status"
        value={state?.status?.status ?? 'idle'}
        valueClass={statusColor(state?.status?.status)}
      />
      <Stat
        label="Calls / hr"
        value={
          state?.status
            ? `${state.status.calls_made_this_hour ?? 0} / ${state.status.max_calls_per_hour ?? '∞'}`
            : '-'
        }
      />
      <Stat
        label="Tokens / hr"
        value={state?.status ? formatTokens(state.status.tokens_used_this_hour) : '-'}
      />
      <Stat label="Decisions pending" value={state?.decisionsCount ?? 0} />
      <Stat
        label="Circuit"
        value={state?.circuit?.state ?? 'closed'}
        valueClass={state?.circuit?.state === 'open' ? 'text-ralph-danger' : ''}
      />
      {state?.fixPlan && (
        <div className="col-span-2 rounded-md bg-black/30 border border-ralph-border p-3 text-xs text-slate-300">
          fix_plan.md: {state.fixPlan.done}/{state.fixPlan.total} done
          {state.fixPlan.inProgress > 0 ? ` (${state.fixPlan.inProgress} in progress)` : ''}
        </div>
      )}
      {state?.status?.current_task && (
        <div className="col-span-2 rounded-md bg-black/30 border border-ralph-border p-3 text-xs text-slate-300">
          current_task: <span className="font-mono">{state.status.current_task}</span>
        </div>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string | number;
  valueClass?: string;
}) {
  return (
    <div className="rounded-md bg-ralph-surface border border-ralph-border p-3">
      <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-1 text-sm font-medium ${valueClass ?? 'text-slate-100'}`}>{value}</div>
    </div>
  );
}

function statusColor(status?: string): string {
  switch (status) {
    case 'running':
    case 'active':
      return 'text-ralph-ok';
    case 'paused':
    case 'api_limit':
      return 'text-ralph-warn';
    case 'error':
    case 'failed':
      return 'text-ralph-danger';
    default:
      return 'text-slate-200';
  }
}

function formatTokens(n?: number): string {
  if (!n) return '0';
  if (n > 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

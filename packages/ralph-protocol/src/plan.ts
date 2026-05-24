import type { DecisionItem } from '@ralph-director/shared';

export interface PlanHumanDecision {
  decisionId: string;
  question: string;
  options: { key: string; label: string }[];
  status: 'pending' | 'decided' | 'skipped';
  recommendation?: string;
  chosen?: string;
}

export interface PlanFile {
  metadata: Record<string, string>;
  humanDecisions: PlanHumanDecision[];
  raw: string;
}

const META_LINE = /^- ([\w-]+):\s*(.*)$/;

export function parsePlanMarkdown(raw: string, planFile: string): PlanFile {
  const lines = raw.split(/\r?\n/);
  const metadata: Record<string, string> = {};
  const decisions: PlanHumanDecision[] = [];

  let section: 'none' | 'metadata' | 'human' = 'none';
  let current: PlanHumanDecision | null = null;

  const flush = () => {
    if (current) decisions.push(current);
    current = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\r$/, '');
    if (/^##\s+Metadata/i.test(line)) {
      flush();
      section = 'metadata';
      continue;
    }
    if (/^##\s+Human Decisions/i.test(line)) {
      flush();
      section = 'human';
      continue;
    }
    if (/^##\s+/.test(line) && !/^###\s+/.test(line)) {
      flush();
      section = 'none';
      continue;
    }
    if (section === 'metadata') {
      const m = META_LINE.exec(line.trim());
      if (m) metadata[m[1]!] = m[2] ?? '';
      continue;
    }
    if (section === 'human') {
      const heading = /^###\s+(D\d+):\s*(.*)$/.exec(line.trim());
      if (heading) {
        flush();
        current = {
          decisionId: heading[1] ?? '',
          question: heading[2] ?? '',
          options: [],
          status: 'pending',
        };
        continue;
      }
      if (!current) continue;
      const trimmed = line.trim();
      if (/^-\s+[Ss]tatus:/.test(trimmed)) {
        const value = trimmed.replace(/^-\s+[Ss]tatus:\s*/, '').toLowerCase();
        if (value.includes('decided')) current.status = 'decided';
        else if (value.includes('skipped')) current.status = 'skipped';
        else current.status = 'pending';
      } else if (/^-\s+[Cc]hosen:/.test(trimmed)) {
        current.chosen = trimmed.replace(/^-\s+[Cc]hosen:\s*/, '').trim();
      } else if (/^-\s+[Rr]ecommendation:/.test(trimmed)) {
        current.recommendation = trimmed.replace(/^-\s+[Rr]ecommendation:\s*/, '').trim();
      } else if (/^-\s+[A-Z][0-9]?:/.test(trimmed.replace(/^-\s+/, ''))) {
        const optMatch = /^([A-Z][0-9]?):\s*(.*)$/.exec(trimmed.replace(/^-\s+/, ''));
        if (optMatch) {
          current.options.push({ key: optMatch[1] ?? '', label: optMatch[2] ?? '' });
        }
      }
    }
  }
  flush();

  return { metadata, humanDecisions: decisions, raw };
}

/**
 * Apply a Chosen value to a plan file's Human Decisions section.
 * Mirrors the awk-based logic in `.ralph/scripts/ralph-decisions-resolve.sh`.
 */
export function applyChosenToPlan(raw: string, decisionId: string, chosen: string): string {
  const lines = raw.split(/\r?\n/);
  const out: string[] = [];
  let inTarget = false;
  let statusRewritten = false;
  let chosenRewritten = false;

  for (const line of lines) {
    const heading = /^###\s+(D\d+):/.exec(line.trim());
    if (heading) {
      inTarget = heading[1] === decisionId;
      out.push(line);
      continue;
    }
    if (/^##\s+/.test(line.trim())) {
      inTarget = false;
      out.push(line);
      continue;
    }
    if (inTarget) {
      if (/^-\s+[Ss]tatus:/.test(line.trim())) {
        out.push('- Status: decided');
        statusRewritten = true;
        continue;
      }
      if (/^-\s+[Cc]hosen:/.test(line.trim())) {
        out.push(`- Chosen: ${chosen}`);
        chosenRewritten = true;
        continue;
      }
    }
    out.push(line);
  }

  // If the heading existed but Chosen line was missing, append before next section.
  if (inTarget === false && (!statusRewritten || !chosenRewritten)) {
    // Best-effort: insert after the matching heading if needed.
    const headingIndex = out.findIndex((l) => new RegExp(`^###\\s+${decisionId}:`).test(l.trim()));
    if (headingIndex >= 0) {
      const insertions: string[] = [];
      if (!statusRewritten) insertions.push('- Status: decided');
      if (!chosenRewritten) insertions.push(`- Chosen: ${chosen}`);
      if (insertions.length > 0) {
        out.splice(headingIndex + 1, 0, ...insertions);
      }
    }
  }

  return out.join('\n');
}

/**
 * Convert plan-level decisions into the project-wide DecisionItem[] view.
 */
export function planDecisionsToItems(
  plan: PlanFile,
  planFilePath: string,
): DecisionItem[] {
  return plan.humanDecisions.map((d) => ({
    planFile: planFilePath,
    decisionId: d.decisionId,
    question: d.question,
    options: d.options,
    status: d.status,
    chosen: d.chosen,
  }));
}

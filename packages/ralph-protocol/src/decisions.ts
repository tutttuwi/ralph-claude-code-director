import type { DecisionItem } from '@ralph-director/shared';

const DECISIONS_TABLE_HEADER = /^\|\s*Plan\s*\|\s*判断 ID\s*\|/;

/**
 * Parse the auto-generated `.ralph/decisions-pending.md` index table.
 * The bash side regenerates this file from each plan's `Human Decisions` section,
 * so this only surfaces the *currently pending* items.
 */
export function parseDecisionsPending(markdown: string): DecisionItem[] {
  const lines = markdown.split(/\r?\n/);
  const items: DecisionItem[] = [];
  let inTable = false;
  let sawSeparator = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inTable && sawSeparator) inTable = false;
      continue;
    }
    if (DECISIONS_TABLE_HEADER.test(line)) {
      inTable = true;
      sawSeparator = false;
      continue;
    }
    if (!inTable) continue;
    if (/^\|\s*-+\s*\|/.test(line)) {
      sawSeparator = true;
      continue;
    }
    if (!sawSeparator) continue;
    if (!line.startsWith('|')) {
      inTable = false;
      continue;
    }
    const cells = splitTableRow(line);
    if (cells.length < 4) continue;
    const [planFile, decisionRaw, question, optionsRaw] = cells;
    const decisionId = decisionRaw?.split(':')[0]?.trim() ?? '';
    if (!decisionId) continue;
    items.push({
      planFile: planFile?.trim() ?? '',
      decisionId,
      question: question?.trim() ?? '',
      options: parseOptions(optionsRaw ?? ''),
      status: 'pending',
    });
  }
  return items;
}

function splitTableRow(line: string): string[] {
  const inner = line.replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((cell) => cell.replace(/\\\|/g, '|'));
}

function parseOptions(raw: string): DecisionItem['options'] {
  if (!raw) return [];
  return raw
    .split(/\s*\/\s*/)
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment) => {
      const m = /^([A-Z][0-9]?):\s*(.*)$/.exec(segment);
      if (m) {
        return { key: m[1] ?? segment, label: m[2] ?? segment };
      }
      return { key: segment, label: segment };
    });
}

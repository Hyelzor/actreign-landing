import { rules, scan, sources } from './scan.js';

const weights = { high: 32, medium: 18 };

export function riskLevel(score) {
  if (score >= 60) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

export function countWords(text) {
  return (text.match(/\S+/g) || []).length;
}

// Builds a stored report. Only results and short excerpts are kept, not the full text.
export function assess({ text, name, source = 'Pasted text', frameworks = Object.keys(sources), now = new Date(), id }) {
  const findings = scan(text, frameworks);
  const score = Math.min(100, findings.reduce((sum, item) => sum + weights[item.severity], 0));
  const flagged = new Set(findings.map(item => item.id));
  const checklist = rules
    .filter(rule => frameworks.includes(rule.framework))
    .map(rule => ({ id: rule.id, label: rule.check, framework: rule.framework, status: flagged.has(rule.id) ? 'review' : 'clear' }));
  return {
    id: id || `scan-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: name?.trim() || defaultName(text),
    source,
    words: countWords(text),
    date: now.toISOString(),
    frameworks,
    score,
    level: riskLevel(score),
    findings,
    checklist,
  };
}

function defaultName(text) {
  const first = text.trim().split(/\n/)[0].replace(/\s+/g, ' ').slice(0, 48).trim();
  return first ? first + (first.length === 48 ? '…' : '') : 'Untitled contract';
}

export function summarize(report) {
  const { findings, frameworks } = report;
  if (!findings.length) {
    return 'No flagged wording in the checked categories. This doesn’t rule out other risks, so review the full agreement before signing.';
  }
  const parts = [];
  const dataAct = findings.filter(item => item.framework === 'dataAct');
  const pld = findings.filter(item => item.framework === 'pld');
  if (dataAct.length) parts.push(`${dataAct.length} Data Act switching ${dataAct.length === 1 ? 'term needs' : 'terms need'} review`);
  if (pld.length) parts.push(`${pld.length} liability ${pld.length === 1 ? 'clause may' : 'clauses may'} conflict with the PLD`);
  const high = findings.filter(item => item.severity === 'high').length;
  const lead = parts.join(', and ').replace(/^./, c => c.toUpperCase()) + '.';
  const next = high
    ? ` Rewrite the ${high} high-risk ${high === 1 ? 'clause' : 'clauses'} before signature.`
    : ' Consider the suggested rewrites before signature.';
  return lead + next + (frameworks.length < 2 ? ' Only one framework was checked.' : '');
}

export function monthKey(iso) {
  return iso.slice(0, 7);
}

export function stats(reports, now = new Date()) {
  const thisMonth = now.toISOString().slice(0, 7);
  const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const month = reports.filter(r => monthKey(r.date) === thisMonth).length;
  const lastMonth = reports.filter(r => monthKey(r.date) === previous).length;
  const since = now.getTime() - 30 * 864e5;
  const weekSince = now.getTime() - 7 * 864e5;
  const recent = reports.filter(r => Date.parse(r.date) >= since);
  const highRisk = recent.filter(r => r.level === 'high');
  const ordered = [...reports].sort((a, b) => a.date.localeCompare(b.date));
  const average = reports.length ? Math.round(reports.reduce((sum, r) => sum + r.score, 0) / reports.length) : null;
  const checks = reports.flatMap(r => r.checklist.filter(item => item.framework === 'dataAct'));
  return {
    total: reports.length,
    month,
    lastMonth,
    highRisk: highRisk.length,
    highRiskThisWeek: highRisk.filter(r => Date.parse(r.date) >= weekSince).length,
    highRiskBy: {
      pld: highRisk.filter(r => r.findings.some(f => f.framework === 'pld')).length,
      dataAct: highRisk.filter(r => r.findings.some(f => f.framework === 'dataAct')).length,
    },
    average,
    trend: ordered.slice(-12).map(r => r.score),
    dataAct: {
      clear: checks.filter(item => item.status === 'clear').length,
      review: checks.filter(item => item.status === 'review').length,
    },
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(reports) {
  const rows = [['Contract', 'Date', 'Risk score', 'Risk level', 'Frameworks', 'Flag', 'Framework', 'Severity', 'Excerpt', 'Suggested rewrite']];
  for (const r of reports) {
    const base = [r.name, r.date, r.score, r.level, r.frameworks.map(f => sources[f].label).join(' + ')];
    if (!r.findings.length) rows.push([...base, '', '', '', '', '']);
    for (const f of r.findings) rows.push([...base, f.title, sources[f.framework].label, f.severity, f.excerpt, f.rewrite]);
  }
  return rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}

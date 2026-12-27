import test from 'node:test';
import assert from 'node:assert/strict';
import { example } from '../src/scan.js';
import { assess, riskLevel, stats, summarize, toCsv } from '../src/report.js';

const now = new Date('2026-05-12T09:00:00Z');

test('scores flagged clauses by severity and keeps a checklist', () => {
  const report = assess({ text: example, name: 'MSA', now });
  assert.deepEqual(report.findings.map(f => f.id), ['fees', 'as-is', 'liability']);
  assert.equal(report.score, 82);
  assert.equal(report.level, 'high');
  assert.equal(report.checklist.length, 6);
  assert.equal(report.checklist.find(c => c.id === 'export').status, 'clear');
  assert.equal(report.words, 44);
  assert.match(summarize(report), /1 Data Act switching term needs review/);
  assert.equal(report.text, undefined);
});

test('limits checks to the chosen frameworks and names untitled scans', () => {
  const report = assess({ text: example, frameworks: ['dataAct'], now });
  assert.deepEqual(report.findings.map(f => f.id), ['fees']);
  assert.equal(report.checklist.length, 3);
  assert.match(report.name, /^The service is provided/);
  assert.equal(riskLevel(report.score), 'medium');
  assert.equal(assess({ text: 'Customers can export at any time.', now }).score, 0);
});

test('summarizes the workspace over the right periods', () => {
  const reports = [
    assess({ text: example, now }),
    assess({ text: 'Fine.', now: new Date('2026-05-02T09:00:00Z') }),
    assess({ text: example, now: new Date('2026-04-20T09:00:00Z') }),
  ];
  const s = stats(reports, now);
  assert.equal(s.month, 2);
  assert.equal(s.lastMonth, 1);
  assert.equal(s.highRisk, 2);
  assert.equal(s.highRiskThisWeek, 1);
  assert.equal(s.average, 55);
  assert.deepEqual(s.trend, [82, 0, 82]);
  assert.equal(stats([], now).average, null);
});

test('exports CSV safely', () => {
  const csv = toCsv([assess({ text: example, name: '=HYPERLINK("x")', now })]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 4);
  assert.ok(lines[1].startsWith(`"'=HYPERLINK(""x"")"`));
});

import {
  ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, ChevronDown, CircleCheck, CircleDot, ClipboardPaste, Copy, createIcons,
  Download, Ellipsis, Eraser, FileDown, FileSearch, FileText, FileUp, Gauge, House, LifeBuoy, ListChecks, LockKeyhole,
  LogIn, Moon, Plus, Printer, ScanLine, Search, ShieldCheck, Sparkles, Sun, Trash2, TriangleAlert, Upload,
} from 'lucide';
import { example, sources } from './scan.js';
import { assess, stats, summarize, toCsv } from './report.js';

const icons = {
  ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, ChevronDown, CircleCheck, CircleDot, ClipboardPaste, Copy, Download,
  Ellipsis, Eraser, FileDown, FileSearch, FileText, FileUp, Gauge, House, LifeBuoy, ListChecks, LockKeyhole, LogIn, Moon,
  Plus, Printer, ScanLine, Search, ShieldCheck, Sparkles, Sun, Trash2, TriangleAlert, Upload,
};
const drawIcons = () => createIcons({ icons });

const STORE = 'actreign.scans';
const MAX_CHARS = 100000;
const PAGE = 6;
const $ = selector => document.querySelector(selector);
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const levelLabel = { high: 'High risk', medium: 'Medium risk', low: 'Low risk' };

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) if (child != null && child !== false) node.append(child);
  return node;
}
const icon = name => h('i', { 'data-lucide': name });
const svg = (tag, attrs = {}) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

// Storage
function load() {
  try {
    const value = JSON.parse(localStorage.getItem(STORE) || '[]');
    return Array.isArray(value) ? value.filter(r => r && r.id && Array.isArray(r.findings)) : [];
  } catch { return []; }
}
let reports = load();
let selected = reports[0]?.id;
let showAll = false;
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(reports)); } catch { toast('Couldn’t save to this browser. Your scan is shown but won’t be kept.'); }
}

// Toast
let toastTimer;
function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 2800);
}

// Theme
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  for (const button of document.querySelectorAll('[data-theme-choice]')) button.setAttribute('aria-pressed', String(button.dataset.themeChoice === theme));
  try { localStorage.setItem('actreign.theme', theme); } catch {}
}
for (const button of document.querySelectorAll('[data-theme-choice]')) button.addEventListener('click', () => setTheme(button.dataset.themeChoice));
setTheme(document.documentElement.dataset.theme || 'light');

// Profile menu
const profile = $('#profile-button');
const menu = $('#profile-menu');
function setMenu(open) {
  menu.hidden = !open;
  profile.setAttribute('aria-expanded', String(open));
}
profile.addEventListener('click', () => setMenu(menu.hidden));
document.addEventListener('click', event => { if (!menu.hidden && !event.target.closest('.profile')) setMenu(false); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) { setMenu(false); profile.focus(); }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    $('#global-search').focus();
  }
});
$('#clear-history').addEventListener('click', () => {
  setMenu(false);
  if (!reports.length) return toast('There’s no scan history to clear.');
  if (!confirm('Delete every saved scan from this browser?')) return;
  reports = [];
  selected = undefined;
  save();
  render();
  toast('Scan history cleared.');
});

// Welcome
function renderWelcome() {
  const now = new Date();
  const hour = now.getHours();
  const part = hour < 5 ? 'evening' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  $('#greeting').replaceChildren('Good ', h('em', { class: 'accent' }, part + '.'));
  $('#today').textContent = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  const stars = $('.stars');
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const x = 120 + Math.cos(angle) * 92;
    const y = 120 + Math.sin(angle) * 92;
    const points = [];
    for (let p = 0; p < 10; p++) {
      const r = p % 2 ? 5 : 12;
      const a = -Math.PI / 2 + (p * Math.PI) / 5;
      points.push(`${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`);
    }
    stars.append(svg('polygon', { points: points.join(' ') }));
  }
}

// KPIs
function chip(node, text, tone, direction) {
  node.className = `chip chip-${tone}`;
  node.replaceChildren(...(direction ? [icon(direction === 'up' ? 'arrow-up' : 'arrow-down')] : []), text);
  node.hidden = !text;
}
function renderKpis() {
  const now = new Date();
  const s = stats(reports, now);
  $('#kpi-month').textContent = s.month;
  const previous = monthFormat.format(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  if (s.lastMonth) {
    const change = Math.round(((s.month - s.lastMonth) / s.lastMonth) * 100);
    chip($('#kpi-month-chip'), `${Math.abs(change)}% vs ${previous}`, change >= 0 ? 'green' : 'gray', change >= 0 ? 'up' : 'down');
  } else chip($('#kpi-month-chip'), s.month ? 'New this month' : '', 'blue');
  const bars = $('#kpi-month-bars');
  bars.replaceChildren();
  const months = [];
  for (let i = 5; i >= 0; i--) months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
  const counts = months.map(m => reports.filter(r => { const d = new Date(r.date); return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth(); }).length);
  const peak = Math.max(1, ...counts);
  months.forEach((m, i) => bars.append(h('span', { class: i === 5 ? 'current' : '', style: `--h:${Math.max(6, (counts[i] / peak) * 100)}%`, title: `${monthFormat.format(m)}: ${counts[i]}` }, h('b', {}, monthFormat.format(m).slice(0, 1)))));
  $('#kpi-month-foot').textContent = `${s.total} ${s.total === 1 ? 'scan' : 'scans'} saved on this device`;

  $('#kpi-high').textContent = s.highRisk;
  chip($('#kpi-high-chip'), s.highRiskThisWeek ? `${s.highRiskThisWeek} this week` : '', 'red', 'up');
  $('#kpi-high-foot').replaceChildren(
    h('span', { class: 'dots', 'aria-hidden': 'true' }, ...Array.from({ length: 4 }, (_, i) => h('i', { class: i < Math.min(4, s.highRisk) ? 'on' : '' }))),
    s.highRisk ? `${s.highRiskBy.pld} PLD • ${s.highRiskBy.dataAct} Data Act` : 'No high-risk contracts',
  );

  $('#kpi-avg').textContent = s.average ?? '—';
  const trend = s.trend;
  if (trend.length >= 2) {
    const delta = trend.at(-1) - trend.at(-2);
    chip($('#kpi-avg-chip'), `${Math.abs(delta)} pts`, delta > 0 ? 'red' : 'green', delta > 0 ? 'up' : 'down');
  } else chip($('#kpi-avg-chip'), '', 'gray');
  const spark = $('#kpi-spark');
  spark.replaceChildren();
  if (trend.length >= 2) {
    const pts = trend.map((v, i) => [(i / (trend.length - 1)) * 158 + 1, 40 - (v / 100) * 36]);
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const defs = svg('defs');
    const grad = svg('linearGradient', { id: 'spark-fill', x1: 0, x2: 0, y1: 0, y2: 1 });
    grad.append(svg('stop', { offset: 0, 'stop-color': 'currentColor', 'stop-opacity': '.22' }), svg('stop', { offset: 1, 'stop-color': 'currentColor', 'stop-opacity': 0 }));
    defs.append(grad);
    spark.append(defs, svg('path', { d: `${line} L159 44 L1 44 Z`, fill: 'url(#spark-fill)' }), svg('path', { d: line, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }));
    const [lx, ly] = pts.at(-1);
    spark.append(svg('circle', { cx: lx, cy: ly, r: 2.6, fill: 'currentColor' }));
  }
  $('#kpi-avg-foot').textContent = s.total ? `Across ${s.total} ${s.total === 1 ? 'scan' : 'scans'} · lower is better` : 'Run a scan to see your score';

  const latest = reports[0];
  const checks = latest ? latest.checklist.filter(c => c.framework === 'dataAct') : [];
  const clear = checks.filter(c => c.status === 'clear').length;
  const review = checks.length - clear;
  const chips = $('#kpi-dataact-chips');
  chips.replaceChildren();
  if (checks.length) {
    chips.append(h('span', { class: 'chip chip-green' }, icon('circle-check'), `${clear} of ${checks.length} clear`));
    if (review) chips.append(h('span', { class: 'chip chip-amber' }, icon('circle-dot'), `${review} to review`));
    $('#kpi-dataact-sub').textContent = `Last assessed ${dateFormat.format(new Date(latest.date))}`;
  } else {
    chips.append(h('span', { class: 'chip chip-gray' }, latest ? 'Not checked in latest scan' : 'No scans yet'));
    $('#kpi-dataact-sub').textContent = latest ? 'The latest scan only checked the PLD' : 'Switching, export, and deletion terms';
  }
  const bar = $('#kpi-dataact-bar');
  bar.replaceChildren(...(checks.length ? checks : Array.from({ length: 3 }, () => ({ status: 'none' }))).map(c => h('span', { class: c.status })));
}

// Scan form
const form = $('#scan-form');
const input = $('#contract');
const nameInput = $('#contract-name');
const run = $('#run');
const message = $('#form-message');
let source = 'Pasted text';
function updateForm() {
  run.disabled = !input.value.trim();
  $('#counter').textContent = `${input.value.length.toLocaleString('en-GB')} / ${MAX_CHARS.toLocaleString('en-GB')} characters`;
}
input.addEventListener('input', () => { message.textContent = ''; if (!input.value) source = 'Pasted text'; updateForm(); });
$('#sample').addEventListener('click', () => {
  input.value = example;
  if (!nameInput.value) nameInput.value = 'Sample cloud services terms';
  source = 'Pasted text';
  updateForm();
  input.focus();
});

const tabs = [...document.querySelectorAll('.segmented [role=tab]')];
function selectTab(tab) {
  for (const t of tabs) {
    const active = t === tab;
    t.setAttribute('aria-selected', String(active));
    t.tabIndex = active ? 0 : -1;
    $('#' + t.getAttribute('aria-controls')).hidden = !active;
  }
}
for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const next = tabs[(tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    selectTab(next);
    next.focus();
  });
}

async function readFile(file) {
  message.textContent = '';
  if (!file) return;
  if (file.size > 1024 * 1024) { message.textContent = 'That file is larger than 1 MB. Paste the relevant sections instead.'; return; }
  const extension = (file.name.split('.').pop() || '').toLowerCase();
  if (!['txt', 'md', 'html', 'htm', 'csv'].includes(extension) && !file.type.startsWith('text/')) {
    message.textContent = 'Upload a plain text, Markdown, or HTML file. For PDF or Word, copy the text and paste it.';
    return;
  }
  let text = await file.text();
  if (['html', 'htm'].includes(extension) || file.type === 'text/html') {
    text = new DOMParser().parseFromString(text, 'text/html').body.textContent || '';
  }
  text = text.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_CHARS);
  if (!text) { message.textContent = 'That file doesn’t contain any text.'; return; }
  input.value = text;
  if (!nameInput.value) nameInput.value = file.name.replace(/\.[^.]+$/, '');
  const size = file.size < 1024 ? `${file.size} B` : `${Math.round(file.size / 1024)} KB`;
  source = `Upload · ${extension.toUpperCase()} · ${size}`;
  selectTab(tabs[0]);
  updateForm();
  toast(`Loaded ${file.name}. Review the text, then run the scan.`);
}
$('#file').addEventListener('change', event => readFile(event.target.files[0]).finally(() => { event.target.value = ''; }));
const dropzone = $('#dropzone');
dropzone.addEventListener('dragover', event => { event.preventDefault(); dropzone.classList.add('over'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('over'));
dropzone.addEventListener('drop', event => { event.preventDefault(); dropzone.classList.remove('over'); readFile(event.dataTransfer.files[0]); });

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!input.value.trim()) return;
  const report = assess({ text: input.value, name: nameInput.value, source, frameworks: $('#frameworks').value.split(',') });
  reports.unshift(report);
  selected = report.id;
  save();
  render();
  input.value = '';
  nameInput.value = '';
  source = 'Pasted text';
  updateForm();
  const panel = $('#report');
  panel.focus({ preventScroll: true });
  if (matchMedia('(max-width: 1080px)').matches) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  toast(report.findings.length ? `Scan complete: ${report.findings.length} ${report.findings.length === 1 ? 'clause' : 'clauses'} flagged.` : 'Scan complete: no patterns flagged.');
});

// History
const historySearch = $('#history-search');
const globalSearch = $('#global-search');
const riskFilter = $('#risk-filter');
function filtered() {
  const query = historySearch.value.trim().toLowerCase();
  return reports.filter(r => (riskFilter.value === 'all' || r.level === riskFilter.value) && (!query || r.name.toLowerCase().includes(query) || r.source.toLowerCase().includes(query)));
}
function dataActStatus(report) {
  const checks = report.checklist.filter(c => c.framework === 'dataAct');
  if (!checks.length) return h('span', { class: 'status status-gray' }, 'Not checked');
  const review = checks.filter(c => c.status === 'review').length;
  if (!review) return h('span', { class: 'status status-green' }, icon('circle-check'), 'Clear');
  return h('span', { class: 'status status-amber' }, icon('circle-dot'), 'Needs work');
}
function renderHistory() {
  const rows = $('#history-rows');
  const list = filtered();
  const visible = showAll ? list : list.slice(0, PAGE);
  $('#history-count').textContent = reports.length;
  rows.replaceChildren(...visible.map(r => {
    const open = () => select(r.id);
    return h('tr', { class: r.id === selected ? 'selected' : '', onclick: event => { if (!event.target.closest('button')) open(); } },
      h('td', {}, h('button', { type: 'button', class: 'row-title', 'aria-pressed': String(r.id === selected), onclick: open },
        h('span', { class: 'file-icon' }, icon('file-text')),
        h('span', {}, h('strong', {}, r.name), h('small', {}, `${r.source} • ${formatWords(r.words)}`)))),
      h('td', { class: 'nowrap' }, dateFormat.format(new Date(r.date))),
      h('td', {}, h('span', { class: `score score-${r.level}` }, h('i', {}), String(r.score))),
      h('td', {}, dataActStatus(r)),
      h('td', { class: 'actions' }, h('button', { type: 'button', class: 'icon-button', 'aria-label': `Delete ${r.name}`, onclick: () => remove(r.id) }, icon('trash-2'))),
    );
  }));
  const empty = $('#history-empty');
  empty.hidden = Boolean(list.length);
  $('table').hidden = !list.length;
  empty.replaceChildren(...(reports.length
    ? [icon('file-search'), h('p', {}, 'No scans match your search.')]
    : [icon('file-search'), h('p', {}, 'Your saved scans will appear here.')]));
  $('#history-showing').textContent = list.length ? `Showing ${visible.length} of ${list.length}` : '';
  const more = $('#history-more');
  more.hidden = list.length <= PAGE;
  more.replaceChildren(showAll ? 'Show less' : `View all ${list.length}`, icon(showAll ? 'arrow-up' : 'arrow-right'));
}
function formatWords(words) {
  return words >= 1000 ? `${(words / 1000).toFixed(1).replace(/\.0$/, '')}k words` : `${words} ${words === 1 ? 'word' : 'words'}`;
}
$('#history-more').addEventListener('click', () => { showAll = !showAll; renderHistory(); drawIcons(); });
historySearch.addEventListener('input', () => { globalSearch.value = historySearch.value; renderHistory(); drawIcons(); });
globalSearch.addEventListener('input', () => { historySearch.value = globalSearch.value; renderHistory(); drawIcons(); });
globalSearch.addEventListener('keydown', event => { if (event.key === 'Enter') $('#history').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
riskFilter.addEventListener('change', () => { renderHistory(); drawIcons(); });

function select(id) {
  selected = id;
  renderHistory();
  renderReport();
  drawIcons();
  if (matchMedia('(max-width: 1080px)').matches) $('#report').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function remove(id) {
  const report = reports.find(r => r.id === id);
  reports = reports.filter(r => r.id !== id);
  if (selected === id) selected = reports[0]?.id;
  save();
  render();
  toast(`Deleted ${report?.name || 'scan'}.`);
}

// Report
function gauge(score, level) {
  const size = 168;
  const r = 70;
  const length = Math.PI * 2 * r * 0.75;
  const root = svg('svg', { viewBox: `0 0 ${size} ${size}`, class: `gauge gauge-${level}`, 'aria-hidden': 'true' });
  const common = { cx: 84, cy: 84, r, fill: 'none', 'stroke-width': 13, 'stroke-linecap': 'round', transform: 'rotate(135 84 84)' };
  root.append(
    svg('circle', { ...common, class: 'track', 'stroke-dasharray': `${length} 999` }),
    svg('circle', { ...common, class: 'value', 'stroke-dasharray': `${(score / 100) * length} 999` }),
  );
  return root;
}
function copy(text, label) {
  (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => toast(label), () => toast('Couldn’t copy. Select the text and copy it manually.'));
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = h('a', { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'scan';

function renderReport() {
  const panel = $('#report');
  const report = reports.find(r => r.id === selected);
  if (!report) {
    panel.replaceChildren(h('div', { class: 'empty empty-report' },
      h('span', { class: 'empty-art' }, icon('scan-line')),
      h('h2', {}, 'Your report will appear here'),
      h('p', {}, 'Run a scan to see a risk score, flagged clauses, suggested rewrites, and an exit checklist.'),
      h('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: () => { $('#sample').click(); $('#new-scan').scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, icon('sparkles'), 'Try the sample contract'),
    ));
    return;
  }
  const date = new Date(report.date);
  const high = report.findings.filter(f => f.severity === 'high').length;
  const cleared = report.checklist.filter(c => c.status === 'clear').length;

  const findings = report.findings.length
    ? report.findings.map((f, i) => h('article', { class: `finding finding-${f.severity}` },
        h('header', {},
          h('span', { class: `tag tag-${f.severity}` }, f.severity === 'high' ? 'High' : 'Medium'),
          h('span', { class: `tag tag-${f.framework}` }, sources[f.framework].label),
          h('h4', {}, f.title),
          h('span', { class: 'finding-index' }, `§ ${i + 1}`)),
        h('blockquote', {}, `“${f.excerpt}”`),
        h('p', {}, f.why, ' ', f.prompt),
        h('a', { class: 'link small-link', href: sources[f.framework].url, target: '_blank', rel: 'noopener' }, `Read the ${sources[f.framework].label === 'PLD' ? 'directive' : 'regulation'}`, icon('arrow-up-right'))))
    : [h('div', { class: 'all-clear' }, icon('circle-check'), h('p', {}, 'Nothing to rewrite. All checked categories are clear.'))];

  const rewrites = report.findings.map((f, i) => h('details', { class: 'rewrite', open: i === 0 },
    h('summary', {}, h('span', { class: `tag tag-${f.severity}` }, f.severity === 'high' ? 'High' : 'Medium'), f.title, icon('chevron-down')),
    h('div', { class: 'diff' },
      h('div', { class: 'diff-row before' }, h('span', {}, '−'), h('b', {}, 'Before'), h('p', {}, f.excerpt)),
      h('div', { class: 'diff-row after' }, h('span', {}, '+'), h('b', {}, 'After'), h('p', {}, f.rewrite))),
    h('div', { class: 'rewrite-actions' },
      h('button', { type: 'button', class: 'btn btn-soft btn-xs', onclick: () => copy(f.rewrite, 'Rewrite copied.') }, icon('copy'), 'Copy rewrite'),
      h('span', { class: 'note' }, 'Starting point for counsel, not final wording.'))));

  panel.replaceChildren(
    h('header', { class: 'report-head' },
      h('div', {},
        h('h2', {}, report.name, ' ', h('span', { class: `badge badge-${report.level}` }, h('i', {}), levelLabel[report.level])),
        h('p', {}, `Scanned ${dateFormat.format(date)}, ${timeFormat.format(date)} • ${report.source} • ${report.words.toLocaleString('en-GB')} words`)),
      h('button', { type: 'button', class: 'icon-button', 'aria-label': `Delete ${report.name}`, onclick: () => remove(report.id) }, icon('trash-2'))),
    h('div', { class: 'report-body' },
      h('div', { class: 'overview' },
        h('div', { class: 'gauge-wrap' },
          gauge(report.score, report.level),
          h('div', { class: 'gauge-label' }, h('strong', {}, String(report.score)), h('small', {}, '/ 100'), h('span', {}, 'Risk score')),
          h('span', { class: `badge badge-${report.level} badge-solid` }, report.level === 'high' ? 'High risk — action needed' : report.level === 'medium' ? 'Medium risk — review' : 'Low risk')),
        h('div', { class: 'summary' },
          h('h3', {}, 'Summary'),
          h('p', {}, summarize(report)),
          h('ul', { class: 'meta' },
            h('li', {}, icon('shield-check'), `Framework: ${report.frameworks.map(f => sources[f].name).join(' + ')}`),
            h('li', {}, icon('lock-keyhole'), 'Checked on this device • only results are saved')))),
      h('section', { 'aria-labelledby': 'flags-title' },
        h('div', { class: 'section-title' }, h('h3', { id: 'flags-title' }, 'Flagged clauses'), h('span', { class: `count count-${high ? 'red' : 'gray'}` }, `§ ${report.findings.length}`)),
        h('div', { class: 'findings' }, findings)),
      report.findings.length ? h('section', { 'aria-labelledby': 'rewrite-title' },
        h('div', { class: 'section-title' }, h('h3', { id: 'rewrite-title' }, 'Suggested compliant rewrites'), h('span', { class: 'ai' }, icon('sparkles'), 'Template-based')),
        h('div', { class: 'rewrites' }, rewrites)) : null,
      h('section', { id: 'checklist', 'aria-labelledby': 'checklist-title' },
        h('div', { class: 'section-title' }, h('h3', { id: 'checklist-title' }, 'Exit & liability checklist'), h('span', { class: 'muted' }, `${cleared} of ${report.checklist.length} clear`)),
        h('ul', { class: 'checklist' }, report.checklist.map(c => h('li', { class: c.status },
          icon(c.status === 'clear' ? 'circle-check' : 'triangle-alert'),
          h('span', {}, c.label),
          h('small', {}, sources[c.framework].label),
          h('b', {}, c.status === 'clear' ? 'Clear' : 'Review')))))),
    h('footer', { class: 'report-foot' },
      h('button', { type: 'button', class: 'btn btn-primary btn-xs', onclick: () => window.print() }, icon('file-down'), 'Download PDF'),
      h('button', { type: 'button', class: 'btn btn-soft btn-xs', onclick: () => download(`actreign-${slug(report.name)}.csv`, toCsv([report]), 'text/csv') }, icon('download'), 'Export CSV'),
      h('span', { class: 'muted' }, `Generated ${dateFormat.format(date)}`)),
  );
}

$('#export-all').addEventListener('click', () => {
  if (!reports.length) return toast('Run a scan first, then export your report.');
  download('actreign-scans.csv', toCsv(reports), 'text/csv');
  toast(`Exported ${reports.length} ${reports.length === 1 ? 'scan' : 'scans'}.`);
});
$('#new-scan-cta').addEventListener('click', () => setTimeout(() => input.focus({ preventScroll: true }), 300));

// Highlight the nav tab for the section in view.
const navLinks = [...document.querySelectorAll('.tabs a')];
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    for (const link of navLinks) {
      if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }
}, { rootMargin: '-40% 0px -55% 0px' });
for (const link of navLinks) { const target = $(link.hash); if (target) observer.observe(target); }

function render() {
  renderKpis();
  renderHistory();
  renderReport();
  drawIcons();
}
renderWelcome();
updateForm();
render();

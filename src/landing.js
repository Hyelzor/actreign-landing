import { ArrowLeftRight, FileSearch, LockKeyhole, Menu, Plus, Scale, ScanLine, X } from 'lucide';
import { initPage } from './brand.js';
import { scan, example } from './scan.js';

initPage({ ArrowLeftRight, FileSearch, LockKeyhole, Menu, Plus, Scale, ScanLine, X });

const menu = document.querySelector('#menu');
const navigation = document.querySelector('#navigation');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  navigation.classList.toggle('open', open);
  if (open) navigation.querySelector('a').focus({ preventScroll: true });
}
menu.addEventListener('click', () => setMenu(!navigation.classList.contains('open')));
document.addEventListener('focusin', (event) => {
  if (!navigation.contains(event.target) && !menu.contains(event.target)) setMenu(false);
});
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

const form = document.querySelector('#scan-form');
const input = form.querySelector('#contract');
const clear = form.querySelector('#clear');
const submit = form.querySelector('[type=submit]');
const empty = document.querySelector('#empty-report');
const findings = document.querySelector('#findings');
const heading = document.querySelector('#result-title');
const results = document.querySelector('#results');
function resetFindings() {
  submit.disabled = !input.value.trim();
  clear.disabled = !input.value;
  empty.hidden = false;
  findings.hidden = true;
  heading.textContent = '';
  results.replaceChildren();
}
function loadText(text) {
  input.value = text;
  resetFindings();
  input.focus({ preventScroll: true });
}
function line(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
input.addEventListener('input', resetFindings);
form.querySelector('#sample').addEventListener('click', () => loadText(example));
clear.addEventListener('click', () => loadText(''));
document.querySelector('#sample-cta').addEventListener('click', () => {
  if (!input.value.trim()) loadText(example);
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!input.value.trim()) return;
  const matches = scan(input.value);
  results.replaceChildren();
  for (const { title, excerpt, prompt } of matches) {
    const section = document.createElement('article');
    section.append(line('h4', title), line('blockquote', excerpt), line('p', prompt));
    results.append(section);
  }
  if (!matches.length) results.append(line('p', 'No matching patterns in this text. This doesn’t rule out other risks.'));
  empty.hidden = true;
  findings.hidden = false;
  heading.textContent = matches.length ? `${matches.length} ${matches.length === 1 ? 'flag' : 'flags'} to review` : 'No patterns flagged';
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: 'nearest' });
});
resetFindings();

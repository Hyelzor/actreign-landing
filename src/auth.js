import { Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide';
import { initPage } from './brand.js';
import { googleError, submitAccount, validationError } from './account.js';
import { verify } from './turnstile.js';

initPage({ Eye, EyeOff, LockKeyhole, Mail, UserRound });

const form = document.querySelector('#auth');
const fullName = form.querySelector('#name');
const email = form.querySelector('#email');
const password = form.querySelector('#password');
const toggle = form.querySelector('#show-password');
const submit = form.querySelector('[type=submit]');
const label = submit.querySelector('span');
const initialLabel = label.textContent;
const message = form.querySelector('#message');
const challenge = form.querySelector('#verification');

// This is the public client key, never a Turnstile secret. Only use it on the live site.
const live = ['actreign.com', 'www.actreign.com'].includes(location.hostname);
const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || (live ? '0x4AAAAAAHCZ-_THd6IJQtZC' : '');
if (!siteKey) {
  for (const link of document.querySelectorAll('[data-hosted]')) {
    link.href = new URL(link.getAttribute('href'), 'https://actreign.com').href;
  }
}

toggle.addEventListener('click', () => {
  const visible = password.type === 'password';
  password.type = visible ? 'text' : 'password';
  toggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
});

function clearError() {
  message.replaceChildren();
  for (const input of form.querySelectorAll('[aria-invalid]')) {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }
}
function showError({ message: text, field }) {
  message.textContent = text;
  const input = field && form.elements.namedItem(field);
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', 'message');
    input.focus();
  } else {
    message.focus();
  }
}
function setBusy(text) {
  submit.disabled = Boolean(text);
  for (const input of form.querySelectorAll('.field input')) input.readOnly = Boolean(text);
  label.textContent = text || initialLabel;
  form.setAttribute('aria-busy', String(Boolean(text)));
}

form.noValidate = true;
form.addEventListener('input', clearError);
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  clearError();
  const fields = { email: email.value.trim(), password: password.value };
  if (fullName) fields.name = fullName.value.trim();
  const error = validationError(fields);
  if (error) return showError(error);
  if (!siteKey) {
    showError({ message: 'This preview isn’t connected to the account service. ' });
    const hosted = document.createElement('a');
    hosted.href = fullName ? 'https://actreign.com/register' : 'https://actreign.com/login';
    hosted.textContent = 'Continue on actreign.com';
    message.append(hosted);
    return;
  }
  let verified = false;
  setBusy('Checking security…');
  try {
    const token = await verify(challenge, siteKey);
    verified = true;
    setBusy(fullName ? 'Creating account…' : 'Logging in…');
    const result = await submitAccount(fields, token);
    if (result.location) location.assign(result.location);
    else showError(result);
  } catch {
    showError({ message: verified
      ? 'Couldn’t reach the account service. Please try again.'
      : 'The security check didn’t finish. Check your connection and try again.' });
  } finally {
    setBusy();
  }
});
setBusy();
const googleStatus = new URLSearchParams(location.search).get('gsi');
if (googleStatus) showError({ message: googleError(googleStatus) });

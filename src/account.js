export function validationError({ name, email, password }) {
  if (name !== undefined && !name.trim()) return { field: 'name', message: 'Enter your full name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { field: 'email', message: 'Enter a valid work email address.' };
  }
  if (!password) return { field: 'password', message: 'Enter your password.' };
  if (name !== undefined && password.length < 8) {
    return { field: 'password', message: 'Use at least 8 characters for your password.' };
  }
}

export function googleError(code) {
  const messages = {
    'bad-state': 'Your Google sign-in expired. Please try again.',
    'not-configured': 'Google sign-in is unavailable. Use your email and password instead.',
    'token-exchange-failed': 'Google sign-in failed. Please try again.',
    'account-creation-failed': 'We couldn’t create your account with Google. Try signing up by email.',
  };
  return Object.hasOwn(messages, code) ? messages[code] : 'Google sign-in could not be completed.';
}

// The deployed service owns sessions, password handling, and email verification.
export async function submitAccount(fields, token, request = fetch) {
  if (!token) throw new Error('Verification required');
  const registering = fields.name !== undefined;
  const endpoint = registering ? '/api/auth/register' : '/api/auth/login';
  const response = await request(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ ...fields, turnstile_token: token }),
  });
  const data = await response.json();
  if (response.ok && data.ok === true) {
    return { location: registering
      ? `/verify-email.html?email=${encodeURIComponent(fields.email)}&purpose=verify`
      : '/dashboard.html' };
  }
  for (const field of Object.keys(fields)) {
    const error = data.errors?.[field];
    if (typeof error === 'string' && error) return { field, message: error };
  }
  if (typeof data.message === 'string' && data.message) return { message: data.message };
  if (response.status === 429) return { message: 'Too many attempts. Wait a moment, then try again.' };
  return { message: registering ? 'Couldn’t create your account. Please try again.' : 'Couldn’t log in. Check your email and password.' };
}

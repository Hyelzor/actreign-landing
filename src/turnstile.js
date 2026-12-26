// Load the challenge only after valid input and an explicit submit.
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    const timeout = setTimeout(fail, 15000);
    function fail() {
      clearTimeout(timeout);
      script.remove();
      reject(new Error('Unable to load verification'));
    }
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timeout);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    document.head.append(script);
  });
}

export async function verify(container, sitekey) {
  const turnstile = await loadTurnstile();
  let widget;
  let timeout;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => {
        reject(new Error('Verification failed'));
        return true;
      };
      timeout = setTimeout(fail, 120000);
      widget = turnstile.render(container, {
        sitekey,
        appearance: 'interaction-only',
        size: 'flexible',
        retry: 'never',
        callback: resolve,
        'error-callback': fail,
        'expired-callback': fail,
        'timeout-callback': fail,
      });
    });
  } finally {
    clearTimeout(timeout);
    if (widget !== undefined) turnstile.remove(widget);
    container.replaceChildren();
  }
}

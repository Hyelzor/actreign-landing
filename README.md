# Actreign web pages

The landing page, registration, and login are static pages built with Vite. The scanner checks six wording patterns locally. The 3D illustration loads when visible, respects reduced motion, and uses an interactive SVG when WebGL 2 is unavailable.

## Run locally

Use Node 22.12+ or a newer supported Node release.

```sh
npm ci
npm run dev
```

Open `/`, `/register.html` (also `/signup`), `/login.html`, or `/app.html` for the compliance dashboard. Run `npm run build` and `npm run preview` to review the production output in `dist/`.

## Compliance dashboard

`/app.html` scans pasted or uploaded text against the same local rules, scores it, and suggests template rewrites. Scan results and short excerpts are saved in the browser’s local storage, never the full contract text, and nothing is sent to a server. It lives at its own path so it doesn’t replace the hosted `/dashboard.html`.

## Account service

Serve the built pages and assets alongside Actreign’s existing service. Do not replace the backend, dashboard, or verification and recovery pages with this directory. Preserve these routes on the same origin.

- `POST /api/auth/register` and `POST /api/auth/login` accept JSON and a `turnstile_token`. The server must verify the token and handle credentials and sessions.
- `/api/auth/google` starts Google sign-in. A failed callback can return a `gsi` error code to either form.
- `/verify-email.html`, `/dashboard.html`, and `/forgot-password.html` are hosted by the existing application.

The public Turnstile site key is enabled on the Actreign hostnames. To connect an authorized staging origin, set `VITE_TURNSTILE_SITE_KEY` to that origin’s public key at build time. Never put a secret in a client variable. Without a configured service, previews validate fields locally and offer a link to the hosted site instead of sending credentials.

## Checks

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The browser tests run on a separate local port with simulated security checks, account responses, and redirect destinations. They do not create accounts or send email.

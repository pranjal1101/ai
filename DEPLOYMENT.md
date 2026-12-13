# MarketPulse Deployment Guide

This repository contains three deployable applications:

- `backend/`: Express API and Socket.IO server (Render)
- `frontend/`: main React application (Vercel)
- `demo-erp/`: demonstration ERP website used for activity tracking (a separate Vercel project)

## 1. MongoDB Atlas

1. Create a MongoDB Atlas cluster.
2. Create a database user with a strong password.
3. Add the Render service's outbound network access to the Atlas IP access list. For a quick initial deployment, Atlas may allow access from anywhere, but restrict this as soon as practical.
4. Copy the Atlas connection string. Use a dedicated production database name such as `marketpulse`.
5. Never use a test database URI for production.

## 2. Deploy the backend to Render

1. In Render, create a Blueprint from this repository and select `render.yaml`, or create a Web Service manually.
2. Set the service root directory to `backend`.
3. Build command: `npm ci`.
4. Start command: `npm start`.
5. Health-check path: `/api/health`.
6. Add the environment variables below in the Render dashboard.

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Render-provided port (Render sets this automatically; the blueprint uses 10000) |
| `MONGODB_URI` | Production Atlas connection string |
| `JWT_SECRET` | Random secret, at least 32 characters |
| `JWT_EXPIRES_IN` | `1h` |
| `ADMIN_BOOTSTRAP_TOKEN` | A strong one-time bootstrap secret |
| `ACTIVITY_TOKEN_SECRET` | A different random secret, at least 32 characters |
| `ACTIVITY_TOKEN_EXPIRES_IN` | `2h` |
| `FRONTEND_URL` | Main Vercel app origin; add custom production origin if used |
| `DEMO_SITE_URL` | Demo ERP Vercel app origin |
| `COOKIE_SAME_SITE` | `none` for separate Vercel/Render domains; use `lax` when frontend and API share a site under a custom domain |

Do not put secrets in GitHub files, Vercel variables, or this guide. Store them only in the relevant provider's encrypted environment-variable settings.

## 3. Deploy the main frontend to Vercel

Create a Vercel project from this repository:

- Root directory: `frontend`
- Framework preset: Vite
- Install command: `npm ci`
- Build command: `npm run build`
- Output directory: `dist`

Set the build-time environment variable:

- `VITE_API_BASE_URL=https://YOUR-RENDER-SERVICE.onrender.com/api`

Replace the placeholder with the real Render service URL. Add the final frontend origin to the backend's `FRONTEND_URL` value.

## 4. Deploy the demo ERP website to Vercel

Create a second Vercel project from the same repository:

- Root directory: `demo-erp`
- Framework preset: Vite
- Install command: `npm ci`
- Build command: `npm run build`
- Output directory: `dist`

Set:

- `VITE_API_BASE_URL=https://YOUR-RENDER-SERVICE.onrender.com/api`

Add the deployed demo ERP origin to the backend's `DEMO_SITE_URL` value.

## 5. Cookie, CORS and Socket.IO checks

The app uses an HttpOnly authentication cookie and authenticated Socket.IO connections. The frontend Axios client sends credentials.

- With separate default Vercel and Render domains, set `COOKIE_SAME_SITE=none`; production cookies are Secure.
- For a more reliable production browser experience, use custom domains under the same registrable domain for the frontend and API (for example, `app.example.com` and `api.example.com`) and set `COOKIE_SAME_SITE=lax`.
- `FRONTEND_URL` and `DEMO_SITE_URL` must contain exact origins only (scheme + hostname, no path). Multiple origins are comma-separated.
- Confirm the Render service supports persistent WebSocket connections; Socket.IO can fall back to polling.
- Do not use wildcard CORS origins with credentials.

## 6. First production setup

1. Confirm the API health endpoint returns HTTP 200.
2. Confirm Atlas connectivity in the Render logs.
3. Use the one-time `ADMIN_BOOTSTRAP_TOKEN` to create the first Admin through the documented bootstrap endpoint.
4. Immediately rotate or remove the bootstrap token after the first Admin is created, according to the bootstrap flow's behavior.
5. Log in from the deployed frontend and confirm the browser stores the HttpOnly cookie.
6. Verify company, contact, lead, campaign, task, notification and dashboard workflows.
7. Verify demo ERP events appear against the intended seeded company.
8. Verify authenticated Socket.IO notification delivery and reconnect behavior.
9. Check CORS failures, browser cookie warnings and Render logs.
10. Rotate any temporary secrets and restrict Atlas network access.

## 7. CI verification

The GitHub Actions workflow at `.github/workflows/ci.yml` runs:

- Backend tests against an isolated MongoDB test service.
- Frontend tests, lint and production build.
- Demo ERP tests, lint and production build.

A green CI run is required before treating the release as verified.

## 8. Remaining manual release requirements

The repository can prepare the deployment configuration, but the live release still requires access to the user's Render, Vercel and MongoDB Atlas accounts, creation of the production database, provider environment variables, and verification of the resulting deployed URLs. Do not commit credentials or paste secret values into source control.

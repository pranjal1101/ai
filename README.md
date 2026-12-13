# MarketPulse

**MarketPulse** is a B2B sales intelligence and CRM platform that tracks company activities, identifies buying intent, manages leads and campaigns, and helps sales teams prioritize potential customers.

## Features

- Role-based access for Admin, Sales Manager, Sales Representative and Marketing Manager.
- Company, contact and lead management with assignment and auditable lead status history.
- Demonstration ERP website activity tracking with server-issued company tokens and idempotent event ingestion.
- Rolling 30-day buying-intent scoring with score breakdowns and Low/Medium/High classifications.
- Campaign management, audience targeting and account associations.
- Database-backed analytics dashboard and role-aware data scopes.
- Follow-up task management, persistent notifications and authenticated Socket.IO delivery.
- Automated backend, frontend and end-to-end regression tests.

## Technology

- **Frontend:** React, Vite, React Router, Axios, Recharts, Socket.IO Client.
- **Backend:** Node.js (ES modules), Express, Mongoose, MongoDB, JWT, bcrypt, Socket.IO.
- **Demo ERP:** Vite-based demonstration site that sends activity events to the backend.
- **Deployment target:** Vercel (frontend + demo ERP), Render (API), MongoDB Atlas (database).

## Repository layout

```text
ai/
├── backend/       # Express API, models, services and tests
├── frontend/      # Main React application
├── demo-erp/      # Website activity demonstration
├── .github/       # CI workflows
├── ARCHITECTURE.md
├── IMPLEMENTATION_PLAN.md
├── IMPLEMENTATION_PROGRESS.md
└── DEPLOYMENT.md
```

## Requirements

- Node.js 22 (CI uses Node.js 22)
- npm
- MongoDB 7+ for local development and tests
- Git

## Local setup

Install dependencies separately:

```bash
cd backend && npm ci
cd ../frontend && npm ci
cd ../demo-erp && npm ci
```

Create local environment files from the examples:

- `backend/.env.example` → `backend/.env`
- `frontend/.env.example` → `frontend/.env`
- `demo-erp/.env.example` → `demo-erp/.env`

Set a local MongoDB connection string and strong, distinct development secrets in `backend/.env`. Never commit real `.env` files or secrets.

### Start the applications

Run each command in a separate terminal:

```bash
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm run dev

# Terminal 3
cd demo-erp
npm run dev
```

Local URLs:

- Main app: http://localhost:5173
- Backend health: http://localhost:5000/api/health
- Demo ERP: http://localhost:5174

The backend must connect to MongoDB before it starts accepting requests.

## Tests, lint and production builds

Run the backend suite with MongoDB available and a dedicated test database URI:

```bash
cd backend
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/marketpulse_test npm test
```

On Windows PowerShell, set the variable first:

```powershell
$env:TEST_MONGODB_URI="mongodb://127.0.0.1:27017/marketpulse_test"
npm test
```

Frontend:

```bash
cd frontend
npm test
npm run lint
npm run build
```

Demo ERP:

```bash
cd demo-erp
npm test
npm run lint
npm run build
```

The GitHub Actions workflow runs these checks for pull requests to `main` and pushes to `main`.

## Environment variables

### Backend

See `backend/.env.example`. Important values:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret (at least 32 characters) |
| `JWT_EXPIRES_IN` | JWT lifetime |
| `ACTIVITY_TOKEN_SECRET` | Separate secret for demo activity tokens |
| `ADMIN_BOOTSTRAP_TOKEN` | Secret for initial Admin bootstrap |
| `FRONTEND_URL` | Comma-separated allowed frontend origins |
| `DEMO_SITE_URL` | Comma-separated allowed demo-site origins |
| `COOKIE_SAME_SITE` | Cookie policy: lax, strict or none |
| `PORT` | HTTP server port (provided by hosting platform in production) |

### Frontend and demo ERP

Set `VITE_API_BASE_URL` to the backend API base URL, including `/api`, for example:

```env
VITE_API_BASE_URL=https://your-api.example.com/api
```

Only public configuration belongs in Vite variables. Never put server secrets in `VITE_*` variables.

## Documentation

- [Architecture](./ARCHITECTURE.md)
- [Implementation plan](./IMPLEMENTATION_PLAN.md)
- [Implementation progress and verification status](./IMPLEMENTATION_PROGRESS.md)
- [Production deployment guide](./DEPLOYMENT.md)

## Current release status

M0–M10 implementation is merged to `main`. M11 deployment preparation is on the `deployment/m11-ci-and-release-prep` branch; live hosting setup and production smoke tests still require provider account access and production credentials. M12 AI extensions are optional and are not part of the core release.

## Security notes

- Use distinct, randomly generated secrets for JWT and activity tokens.
- Keep production secrets in hosting-provider environment settings, never in Git.
- Use HTTPS in production.
- Restrict MongoDB Atlas network access and use a least-privilege database user.
- Keep `FRONTEND_URL` and `DEMO_SITE_URL` restricted to exact trusted origins.
- The application uses HttpOnly authentication cookies; configure cross-site cookie settings and custom domains deliberately.
- Use a dedicated database containing a `test` token for automated test cleanup. Never point test helpers at production.

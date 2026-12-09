# MarketPulse

**MarketPulse** is a CRM and account-intelligence platform built on the MERN stack.

---

## 1. Project Overview & Purpose

MarketPulse enables B2B teams to manage companies, contacts, leads, website visitor activities, buying intent scores, marketing campaigns, analytics, follow-up tasks, and real-time notifications from a unified web application.

### Supported Application Roles (Planned)

1. **Admin** — System-wide administration and user management
2. **Sales Manager** — Sales team oversight, permitted accounts, and sales analytics
3. **Sales Representative** — Assigned companies, leads, and follow-up tasks
4. **Marketing Manager** — Campaigns, target audience filtering, and marketing analytics

---

## 2. Technology Stack

### Backend
- **Node.js** (ES Modules)
- **Express.js**
- **MongoDB** & **Mongoose** (installed in M1; database connection and schemas scheduled for M2)
- **Socket.IO** (server structure prepared in M1; authenticated notifications scheduled for M9)
- **dotenv** & **cors**
- **bcrypt** & **jsonwebtoken** (installed in M1; authentication scheduled for M3)
- **nodemon** (development auto-restart)

### Frontend
- **React** (JSX) with **Vite**
- **React Router** (`react-router-dom`)
- **Axios**
- **Recharts** (installed in M1; analytics visualizations scheduled for M8)
- **Lucide React** + **CSS Custom Property Design Tokens** (`src/styles/tokens.css`)

---

## 3. Architecture Overview

MarketPulse follows a **Modular Monolith Architecture with a Layered Backend**.

- **Backend layers:** `routes` → `middleware` → `controllers` → `services` → `models` (plus `config` and `utils`)
- **Frontend layers:** `pages`, `components`, `services`, `context`, `hooks`, `routes`, `utils`, `styles`, and `assets`

Authoritative planning and design documents:
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)
- [IMPLEMENTATION_PROGRESS.md](./IMPLEMENTATION_PROGRESS.md)

---

## 4. Repository Folder Structure

```text
ai/
├── backend/
│   ├── config/
│   │   └── socket.js
│   ├── controllers/
│   │   └── healthController.js
│   ├── middleware/
│   │   └── errorMiddleware.js
│   ├── models/
│   │   └── .gitkeep
│   ├── routes/
│   │   └── healthRoutes.js
│   ├── services/
│   │   └── .gitkeep
│   ├── utils/
│   │   └── .gitkeep
│   ├── .env.example
│   ├── app.js
│   ├── package.json
│   ├── package-lock.json
│   └── server.js
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── assets/
│   │   │   └── .gitkeep
│   │   ├── components/
│   │   │   ├── charts/
│   │   │   │   └── .gitkeep
│   │   │   ├── common/
│   │   │   │   └── .gitkeep
│   │   │   ├── forms/
│   │   │   │   └── .gitkeep
│   │   │   ├── layout/
│   │   │   │   └── .gitkeep
│   │   │   └── tables/
│   │   │       └── .gitkeep
│   │   ├── context/
│   │   │   └── .gitkeep
│   │   ├── hooks/
│   │   │   └── .gitkeep
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   │   └── .gitkeep
│   │   │   ├── campaigns/
│   │   │   │   └── .gitkeep
│   │   │   ├── companies/
│   │   │   │   └── .gitkeep
│   │   │   ├── contacts/
│   │   │   │   └── .gitkeep
│   │   │   ├── dashboard/
│   │   │   │   └── .gitkeep
│   │   │   ├── leads/
│   │   │   │   └── .gitkeep
│   │   │   ├── notifications/
│   │   │   │   └── .gitkeep
│   │   │   ├── profile/
│   │   │   │   └── .gitkeep
│   │   │   ├── tasks/
│   │   │   │   └── .gitkeep
│   │   │   ├── users/
│   │   │   │   └── .gitkeep
│   │   │   └── HomePage.jsx
│   │   ├── routes/
│   │   │   └── AppRoutes.jsx
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   └── healthService.js
│   │   ├── styles/
│   │   │   └── tokens.css
│   │   ├── utils/
│   │   │   └── .gitkeep
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── .gitignore
│   ├── .oxlintrc.json
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── .gitignore
├── ARCHITECTURE.md
├── IMPLEMENTATION_PLAN.md
├── IMPLEMENTATION_PROGRESS.md
└── README.md
```

---

## 5. Prerequisites

- **Node.js** (v20.19.0+ or v22.12.0+; verified with v26.13.1)
- **npm** (v10+ recommended; verified with v11.20.0)
- **Git**

---

## 6. Installation

Install backend and frontend dependencies separately:

```bash
cd backend
npm install
```

```bash
cd frontend
npm install
```

---

## 7. Environment Setup

Create local `.env` files from the provided `.env.example` templates. Never commit `.env` files.

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 8. Running the Application Locally

### Start the Backend

From `backend/`:

```bash
# Development mode (auto-restarts on file changes via nodemon)
npm run dev

# Standard Node startup
npm start
```

### Start the Frontend

From `frontend/`:

```bash
# Start Vite development server
npm run dev

# Create production build
npm run build
```

### Local Development URLs

- **Frontend:** `http://localhost:5173`
- **Backend API Base:** `http://localhost:5000`
- **Backend Health Check:** `http://localhost:5000/api/health`

---

## 9. Backend Health-Check Endpoint

`GET /api/health`

Returns HTTP `200` with JSON:

```json
{
  "success": true,
  "message": "MarketPulse backend is running",
  "data": {
    "status": "healthy"
  }
}
```

---

## 10. Current M1 Implementation Scope & Future Milestone Boundaries

Only **Milestone M1 (Project Initialization and Environment Setup)** is implemented on this branch:
- Backend Express server, environment loading, CORS, Socket.IO server setup, `/api/health` endpoint, and basic 404/error handling.
- Frontend React + Vite application, React Router, Axios API client, CSS design tokens, and the initial MarketPulse connectivity status screen.
- Root `.gitignore`, `README.md`, `.env.example` templates, and Git conventions.
- Intentionally empty future-milestone folders contain `.gitkeep` files only; no placeholder business code is included.

**Out of scope for M1 (scheduled for future milestones M2–M12):**
- **M2:** MongoDB connection and Mongoose schemas/models (`User`, `Company`, `Contact`, `Lead`, `Activity`, `Campaign`, `CampaignAccount`, `Task`, `Notification`)
- **M3:** User registration, login, bcrypt password hashing, JWT authentication, RBAC, and protected routes
- **M4–M9:** CRM CRUD, website activity tracking, buying intent scoring, campaign management, analytics dashboard, tasks, and real-time Socket.IO notifications
- **M10–M12:** QA test suite, deployment, and optional AI extensions

---

## 11. Development Workflow & Git Conventions

MarketPulse follows a milestone-based workflow:
1. Inspect the repository and approved planning documents before starting each milestone.
2. Work on a dedicated feature branch created from `main` (never commit or push directly to `main`).
3. Implement, test locally, and verify integration before committing.
4. Push the feature branch for independent code review before merging via pull request.

### Branch Naming Conventions

- `feature/m1-project-setup`
- `feature/m2-database-foundation`
- `feature/m3-authentication`
- `feature/company-management`
- `feature/lead-management`

### Commit Message Conventions

Use clear, scoped prefixes:
- `chore: initialize backend foundation`
- `chore: initialize frontend foundation`
- `feat: add backend health endpoint`
- `feat: add frontend backend connectivity`
- `docs: add project setup instructions`

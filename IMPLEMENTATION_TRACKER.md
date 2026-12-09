# MarketPulse — Module-wise Implementation Tracker

**Purpose:** Single progress ledger for the complete implementation plan.  
**Ordering rule:** Milestones, modules, subtasks and task order below follow IMPLEMENTATION_PLAN.md.  
**Last updated:** 2026-12-09  
**Current milestone:** M0 complete; M1 is next.  
**Important:** A task marked Done means its planning/documentation output is complete, not that application code exists. M1–M12 remain Not Started unless explicitly updated with implementation evidence.

## Status definitions

- **Done:** Required output exists and has been reviewed.
- **In Progress:** Work has started but acceptance criteria are not all met.
- **Not Started:** No implementation evidence yet.
- **Blocked:** Cannot proceed because a dependency or decision is unresolved.
- **N/A:** Explicitly outside the agreed first-release scope.

For each task, the description records what has been done or what must be produced. Update status, evidence (PR/commit/test), and notes whenever work changes.

---

## M0 — Requirement Finalization and Technical Planning

**Objective:** Convert approved architecture into implementable requirements.  
**Milestone status:** <span>Done</span>

| # | Task (same order as IMPLEMENTATION_PLAN.md) | Status | What was done / required evidence |
|---:|---|---|---|
| 1 | Review the approved architecture document. | Done | Reviewed modular-monolith boundaries, layered backend, roles, data model, workflows, API baseline, security and scope. Recorded unresolved decisions and closed them in M0_REQUIREMENTS.md. |
| 2 | Finalize functional requirements for each module. | Done | Documented behavior, validation, access expectations, acceptance rules and out-of-scope boundaries for authentication, CRM, activity, scoring, campaigns, analytics, tasks and notifications in M0_REQUIREMENTS.md. |
| 3 | Define user roles and permissions. | Done | Finalized Admin, Sales Manager, Sales Representative and Marketing Manager capabilities, team/assignment scoping, deny-by-default and backend enforcement in ROLE_PERMISSION_MATRIX.md. |
| 4 | Finalize database fields and relationships. | Done | Defined User, AuthSession, Company, Contact, Lead, Activity, Campaign, CampaignAccount, Task and Notification fields/relationships, plus key uniqueness and indexing decisions in M0_REQUIREMENTS.md. |
| 5 | Define lead statuses and company statuses. | Done | Lead lifecycle: New, Contacted, Qualified, Proposal, Converted, Lost, with allowed transitions and reopen/correction rules. Company status: Prospect, Customer, Inactive. |
| 6 | Finalize activity event types. | Done | Fixed event identifiers: homepage_visit, product_page_visit, pricing_page_visit, brochure_download, contact_form_submission and repeated_visit; documented validation, idempotency and timestamp rules. |
| 7 | Define the intent scoring calculation and normalization strategy. | Done | Rolling 30-day window; proposed weights retained; raw weighted sum capped to 0–100; no decay in v1; repeat bonus bounded; Low 0–39, Medium 40–69, High 70–100. Formula and recalculation rules documented. |
| 8 | Define campaign performance metrics. | Done | Defined target/associated companies, campaign leads, converted leads, conversion rate and open pipeline with data sources and zero-denominator behavior. Excluded unsupported impression/click/delivery claims. |
| 9 | Define the company identification mechanism for the demonstration ERP website. | Done | Selected explicit demo-company selector plus server-issued opaque tracking token. No IP/fingerprint-based identification or claims of commercial anonymous identification. |
| 10 | Prepare initial UI wireframes. | Done | Added low-fidelity page layouts for global shell, login, dashboard, company/contact/lead, campaigns, tasks/notifications and demo ERP, plus responsive/accessibility rules. |

### M0 deliverables

| Deliverable | Status | Evidence |
|---|---|---|
| Finalized functional requirements | Done | M0_REQUIREMENTS.md |
| Database schema specification | Done | M0_REQUIREMENTS.md; ARCHITECTURE.md |
| Role-permission matrix | Done | ROLE_PERMISSION_MATRIX.md |
| API endpoint specification | Done | M0_REQUIREMENTS.md section 7 |
| UI wireframes | Done | UI_WIREFRAMES.md |
| Initial development backlog | Done | IMPLEMENTATION_PLAN.md |
| Authentication and JWT lifecycle decision | Done | M0_REQUIREMENTS.md section 6 |
| Lead/company status and transition rules | Done | M0_REQUIREMENTS.md sections 3.2 and 3.4 |

**M0 exit criteria:** Satisfied for the agreed first-release scope. Begin M1 using these documented contracts. Changes discovered during implementation must be recorded rather than silently assumed.

---

## M1 — Project Initialization and Environment Setup

**Objective:** Establish a clean and maintainable development environment.  
**Milestone status:** Not Started

### Backend tasks
| # | Task | Status | Completion evidence / description |
|---:|---|---|---|
| 1 | Initialize Node.js project. | Not Started | Create backend package manifest and establish Node version. |
| 2 | Install Express.js. | Not Started | Add Express dependency and verify server boot. |
| 3 | Install Mongoose. | Not Started | Add Mongoose dependency for MongoDB models. |
| 4 | Install dotenv. | Not Started | Load environment variables from local environment. |
| 5 | Install cors. | Not Started | Configure trusted frontend origin(s). |
| 6 | Install bcrypt and JWT dependencies. | Not Started | Add password hashing and JWT/session dependencies. |
| 7 | Install Socket.IO. | Not Started | Add real-time transport dependency for M9. |
| 8 | Configure development scripts. | Not Started | Add start/dev/lint/test scripts as selected. |
| 9 | Create the backend folder structure. | Not Started | Create config, models, routes, controllers, services, middleware, validators and utilities. |
| 10 | Create .env.example. | Not Started | Document required variable names without secrets. |

### Frontend tasks
| # | Task | Status | Completion evidence / description |
|---:|---|---|---|
| 1 | Initialize React using Vite. | Not Started | Scaffold React/Vite application. |
| 2 | Install React Router. | Not Started | Configure client-side routes. |
| 3 | Install Axios. | Not Started | Configure reusable API client and cookie credentials. |
| 4 | Install the selected UI and styling dependencies. | Not Started | Select and document the UI/styling approach before installation. |
| 5 | Install the charting library. | Not Started | Select chart library for analytics screens. |
| 6 | Create the frontend folder structure. | Not Started | Organize pages, components, context, services, hooks and assets. |
| 7 | Configure application routing. | Not Started | Add route shell and not-found handling. |

### Repository tasks
| # | Task | Status | Completion evidence / description |
|---:|---|---|---|
| 1 | Initialize Git. | Done | GitHub repository pranjal1101/ai already exists. Local clone/worktree setup still needs verification during M1. |
| 2 | Create a .gitignore. | Not Started | Ignore node_modules, build output, local env files and generated artifacts. |
| 3 | Add README documentation. | In Progress | README currently exists but is only a placeholder; replace with project setup and overview. |
| 4 | Define the branch and commit conventions. | Not Started | Document branch naming, commit format and PR expectations. |
| 5 | Create the initial project commit. | Not Started | Commit the runnable frontend/backend scaffold after setup. |

**Deliverables:** Working React app, Express server, repository structure, environment configuration and frontend-backend connectivity.  
**Exit criteria:** Frontend/backend start, health endpoint responds, environment loads and no secrets are committed.

---

## M2 — Database and Backend Foundation

**Objective:** Establish database connection and reusable backend infrastructure.  
**Milestone status:** Not Started

### Database configuration
| # | Task | Status | Completion evidence / description |
|---:|---|---|---|
| 1 | Configure MongoDB connection. | Not Started | Configure local/Atlas URI through environment. |
| 2 | Implement database connection handling. | Not Started | Add connection bootstrap and lifecycle handling. |
| 3 | Configure connection failure handling. | Not Started | Fail safely and expose useful operational errors. |
| 4 | Create initial Mongoose schemas. | Not Started | Implement schemas and constraints from M0 requirements. |

### Backend infrastructure
| # | Task | Status | Completion evidence / description |
|---:|---|---|---|
| 1 | Configure Express middleware. | Not Started | Establish middleware order and app bootstrap. |
| 2 | Configure JSON request parsing. | Not Started | Parse JSON with sensible size limits. |
| 3 | Configure CORS. | Not Started | Allow only configured frontend origins and credentials. |
| 4 | Create centralized error handling. | Not Started | Map application errors to standard response envelope. |
| 5 | Create reusable asynchronous error handling. | Not Started | Standardize async controller error propagation. |
| 6 | Create a consistent API response structure. | Not Started | Implement success/error response helpers. |
| 7 | Implement request validation. | Not Started | Validate body, params and query against module contracts. |
| 8 | Configure API route registration. | Not Started | Register version/base-path module routers. |

### Initial database models
| # | Model | Status | Completion evidence / description |
|---:|---|---|---|
| 1 | User | Not Started | User profile, role, active state and team reference. |
| 2 | Company | Not Started | Company profile, ownership, status and intent summary. |
| 3 | Contact | Not Started | Contact identity and company reference. |
| 4 | Lead | Not Started | Lead lifecycle, assignment, company/contact refs and value. |
| 5 | Activity | Not Started | Immutable event, identity/session and idempotency fields. |
| 6 | Campaign | Not Started | Campaign criteria, dates, status and creator. |
| 7 | CampaignAccount | Not Started | Unique campaign-company association and outcome fields. |
| 8 | Task | Not Started | Assignment, due date, status and related records. |
| 9 | Notification | Not Started | User-specific persisted notification. |
| 10 | AuthSession | Not Started | Hashed rotating refresh-session record defined during M0. |

**Deliverables:** MongoDB connection, models, centralized errors, reusable utilities and API foundation.  
**Exit criteria:** Database connects; invalid requests fail consistently; models validate; layered architecture is followed.

---

## M3 — Authentication and Authorization

**Objective:** Implement secure authentication and RBAC.  
**Milestone status:** Not Started

### Backend tasks
| # | Task | Status | Completion evidence / description |
|---:|---|---|---|
| 1 | Implement user registration. | Not Started | Admin-controlled account creation per M0. |
| 2 | Hash passwords using bcrypt. | Not Started | Store hashes only; test password verification. |
| 3 | Implement login. | Not Started | Validate credentials and issue secure cookies. |
| 4 | Generate JWT tokens. | Not Started | Implement 15-minute access token and refresh rotation. |
| 5 | Implement authentication middleware. | Not Started | Verify token, session and active-user state. |
| 6 | Implement role-based authorization middleware. | Not Started | Enforce role capabilities from permission matrix. |
| 7 | Implement current-user endpoint. | Not Started | Implement GET /api/auth/me with safe fields only. |
| 8 | Implement logout and token lifecycle handling according to chosen JWT transport. | Not Started | Rotate/revoke refresh session and clear cookies. |
| 9 | Enforce record-level permissions. | Not Started | Apply team/assignment/campaign scope in service queries. |

### Roles
| Role | Status | Description |
|---|---|---|
| Admin | Defined in M0 | Full system administration and data access. |
| Sales Manager | Defined in M0 | Team-scoped sales records and analytics. |
| Sales Representative | Defined in M0 | Assigned leads/tasks and linked permitted records. |
| Marketing Manager | Defined in M0 | Campaign management and campaign-relevant company/contact data. |

### Frontend tasks
| # | Task | Status | Completion evidence / description |
|---:|---|---|---|
| 1 | Create registration page. | Not Started | Admin-controlled or disabled public registration experience. |
| 2 | Create login page. | Not Started | Match UI_WIREFRAMES.md. |
| 3 | Implement AuthContext. | Not Started | Maintain current-user/session state without localStorage JWT. |
| 4 | Implement protected routes. | Not Started | Redirect unauthenticated users. |
| 5 | Implement role-based navigation. | Not Started | Render only permitted navigation items. |
| 6 | Handle authentication errors. | Not Started | Show validation and server errors safely. |
| 7 | Handle expired authentication sessions. | Not Started | Attempt refresh once, then require sign-in. |

### Testing
| # | Test | Status | Completion evidence / description |
|---:|---|---|---|
| 1 | Valid login. | Not Started | Authenticated session and safe profile returned. |
| 2 | Invalid password. | Not Started | Generic credential error; no session issued. |
| 3 | Duplicate email. | Not Started | Conflict response. |
| 4 | Missing authentication token. | Not Started | 401 response. |
| 5 | Expired or invalid token. | Not Started | Refresh/401 behavior verified. |
| 6 | Unauthorized role access. | Not Started | 403 or scoped 404 behavior verified. |
| 7 | Attempted access to another user's restricted records. | Not Started | Cross-user/team access denied. |

**Deliverables:** Authentication, protected APIs, role-aware frontend and backend authorization.  
**Exit criteria:** All protected endpoints enforce role and record scope.

---

## M4 — Core CRM Modules

**Objective:** Implement primary CRM functionality.  
**Milestone status:** Not Started

### 4.1 Company Management
**Backend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Create company. | Not Started | Validate and persist company. |
| 2 | Retrieve companies. | Not Started | Scoped list with filters, sort and pagination. |
| 3 | Retrieve individual company details. | Not Started | Return scoped company and permitted related summaries. |
| 4 | Update company. | Not Started | Validate editable fields and audit actor. |
| 5 | Delete or archive company according to the data-retention decision. | Not Started | Implement archive-first behavior from M0. |
| 6 | Implement search, filtering, sorting, and pagination. | Not Started | Validate filter/sort allowlists and limits. |

**Frontend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Company listing page. | Not Started | Table, search, filters and pagination. |
| 2 | Company details page. | Not Started | Profile and related tabs. |
| 3 | Add company form. | Not Started | Validated create form. |
| 4 | Edit company form. | Not Started | Validated edit form. |
| 5 | Search and filtering. | Not Started | Connect controls to scoped API query. |
| 6 | Pagination. | Not Started | Server-driven pagination. |

### 4.2 Contact Management
**Backend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Create contact. | Not Started | Validate required company reference. |
| 2 | Retrieve contacts. | Not Started | Scoped list. |
| 3 | Update contact. | Not Started | Validate fields and company scope. |
| 4 | Delete contact. | Not Started | Archive-first behavior. |
| 5 | Associate contact with a company. | Not Started | Verify company exists and is accessible. |

**Frontend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Contact listing. | Not Started | Scoped table/list. |
| 2 | Contact details. | Not Started | Contact profile and company link. |
| 3 | Add and edit contact forms. | Not Started | Validated forms. |
| 4 | Company association. | Not Started | Select permitted company. |

### 4.3 Lead Management
**Backend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Create lead. | Not Started | Validate company/contact relationship. |
| 2 | Retrieve leads. | Not Started | Scoped list. |
| 3 | Update lead. | Not Started | Validate editable fields. |
| 4 | Assign lead to sales representative. | Not Started | Enforce manager/team assignment rules. |
| 5 | Update lead status. | Not Started | Enforce M0 transition graph and audit reason. |
| 6 | Associate lead with company and contact. | Not Started | Verify contact belongs to referenced company. |

**Frontend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Lead listing. | Not Started | Scoped table and filters. |
| 2 | Lead details. | Not Started | Lead profile and status history. |
| 3 | Lead creation form. | Not Started | Validated create flow. |
| 4 | Lead assignment interface. | Not Started | Permitted team members only. |
| 5 | Status management. | Not Started | Display valid transitions only. |
| 6 | Filtering by status and assignee. | Not Started | Server-side filters. |

**Deliverables:** Company, contact and lead CRUD; integrated database-backed CRM.  
**Exit criteria:** Authorized CRUD works and relationships remain valid.

---

## M5 — Website Activity Tracking

**Objective:** Capture visitor interactions from the demonstration ERP website.  
**Milestone status:** Not Started

### Backend tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Define the activity event schema. | Not Started | Implement M0 event identifiers and payload. |
| 2 | Create the activity API. | Not Started | Accept demo tracking events. |
| 3 | Implement event validation. | Not Started | Validate event, token, metadata and timestamp. |
| 4 | Implement activity persistence. | Not Started | Store immutable events. |
| 5 | Add event timestamps. | Not Started | Server timestamp and UTC normalization. |
| 6 | Implement duplicate-event protection using idempotency keys. | Not Started | Unique scoped key; no duplicate score effect. |
| 7 | Associate accepted events with the appropriate demonstration company identity. | Not Started | Validate server-issued demo token. |

### Supported events
| # | Event | Status | Description |
|---:|---|---|---|
| 1 | Homepage visit. | Defined in M0 | homepage_visit. |
| 2 | Product page visit. | Defined in M0 | product_page_visit. |
| 3 | Pricing page visit. | Defined in M0 | pricing_page_visit. |
| 4 | Brochure download. | Defined in M0 | brochure_download. |
| 5 | Contact form submission. | Defined in M0 | contact_form_submission. |
| 6 | Repeated visit. | Defined in M0 | repeated_visit with bounded repeat-bonus rule. |

### ERP website tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Create or configure the demonstration website. | Not Started | Build demo ERP pages and company selector. |
| 2 | Integrate the activity tracking API. | Not Started | Send validated event payloads. |
| 3 | Generate visitor and session identifiers. | Not Started | Pseudonymous demo IDs; no fingerprinting. |
| 4 | Submit events when supported actions occur. | Not Started | Map page/action to event types. |
| 5 | Handle API failures without breaking normal website interactions. | Not Started | Tracking is non-blocking. |

### Testing
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Verify each event type. | Not Started | Contract tests for all six event types. |
| 2 | Verify invalid event rejection. | Not Started | Unknown/malformed event rejected. |
| 3 | Verify duplicate event protection. | Not Started | Repeated idempotency key has no second effect. |
| 4 | Verify correct company association. | Not Started | Valid token maps only to selected demo company. |
| 5 | Verify activity timestamps. | Not Started | UTC/server timestamp behavior. |

**Deliverables:** Tracking API, persisted activity, integrated demo ERP and company activity history.  
**Exit criteria:** Supported interactions are accurately associated with the intended demo company.

---

## M6 — Buying Intent Scoring Engine

**Objective:** Convert recorded website activity into company-level buying intent scores.  
**Milestone status:** Not Started

### Backend tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Create intentScoringService.js. | Not Started | Isolated deterministic scoring service. |
| 2 | Define activity weights. | Defined in M0 | Implement weights in M0_REQUIREMENTS.md. |
| 3 | Implement activity aggregation. | Not Started | Aggregate eligible events in rolling 30-day window. |
| 4 | Implement score normalization. | Defined in M0 | Cap raw weighted sum to 0–100; implement and test. |
| 5 | Implement intent classification. | Defined in M0 | Low 0–39, Medium 40–69, High 70–100. |
| 6 | Update the company intent score. | Not Started | Persist score and calculatedAt. |
| 7 | Implement score recalculation. | Not Started | Deterministic rebuild from Activity source records. |
| 8 | Add duplicate-event safeguards. | Not Started | Enforce M5 idempotency and repeat bonus cap. |
| 9 | Expose score breakdown through the company API. | Not Started | Return explainable event contribution summary. |

### Initial scoring rules
| Activity | Points | Definition status |
|---|---:|---|
| Homepage visit | 5 | Defined in M0 |
| Product page visit | 10 | Defined in M0 |
| Pricing page visit | 20 | Defined in M0 |
| Brochure download | 15 | Defined in M0 |
| Contact form submission | 30 | Defined in M0 |
| Repeated visit | 10 | Defined in M0 |

### Frontend tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Display intent score. | Not Started | Show 0–100 score. |
| 2 | Display intent classification. | Not Started | Show Low/Medium/High accessibly. |
| 3 | Display activity history. | Not Started | Chronological company activity. |
| 4 | Display score breakdown. | Not Started | Explain points by event. |
| 5 | Add intent filters to company listing. | Not Started | Filter by score/classification. |

### Testing
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Verify each activity weight. | Not Started | Test all event contributions. |
| 2 | Verify normalization boundaries. | Not Started | Test 0, 100 and over-100 raw scores. |
| 3 | Verify classification boundaries. | Not Started | Test 39/40 and 69/70. |
| 4 | Verify repeated events. | Not Started | Test distinct sessions and repeat cap. |
| 5 | Verify recalculation consistency. | Not Started | Repeated recalculation yields same result. |
| 6 | Verify that the final score remains between 0 and 100. | Not Started | Property/boundary tests. |

**Deliverables:** Scoring service, company scores/classification and visualization.  
**Exit criteria:** Score is consistently calculated from accepted events and displayed accurately.

---

## M7 — Campaign Management

**Objective:** Allow marketing managers to create campaigns and identify matching companies.  
**Milestone status:** Not Started

### Backend tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Create campaign. | Not Started | Validate campaign fields and creator. |
| 2 | Retrieve campaigns. | Not Started | Scoped list and details. |
| 3 | Update campaigns. | Not Started | Validate mutable fields and dates. |
| 4 | Manage campaign status. | Not Started | Enforce M0 campaign transition rules. |
| 5 | Implement dynamic target filters. | Not Started | Industry, location, company size, minimum intent. |
| 6 | Retrieve matching companies. | Not Started | Scoped query and preview count. |
| 7 | Associate companies with campaigns. | Not Started | Persist CampaignAccount relationships. |
| 8 | Prevent duplicate campaign-company associations. | Not Started | Unique compound index and conflict handling. |
| 9 | Calculate campaign performance metrics. | Defined in M0 | Implement documented formulas and source attribution. |

### Targeting criteria
| # | Criterion | Status | Description |
|---:|---|---|---|
| 1 | Industry. | Defined in M0 | Exact/allowed industry filter. |
| 2 | Location. | Defined in M0 | Normalized location filter. |
| 3 | Company size. | Defined in M0 | Company size category. |
| 4 | Minimum intent score. | Defined in M0 | Numeric threshold 0–100. |

### Frontend tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Campaign listing page. | Not Started | Search, filters, status and metrics. |
| 2 | Create campaign form. | Not Started | Validate criteria and dates. |
| 3 | Edit campaign form. | Not Started | Respect status restrictions. |
| 4 | Target audience configuration. | Not Started | Filter builder. |
| 5 | Matching company listing. | Not Started | Preview matching accounts. |
| 6 | Campaign details page. | Not Started | Campaign summary and associated companies. |
| 7 | Campaign performance display. | Not Started | Show only supported metrics. |

### Testing
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Campaign creation. | Not Started | Valid and invalid create cases. |
| 2 | Invalid filter validation. | Not Started | Reject unsupported fields/operators. |
| 3 | Dynamic company filtering. | Not Started | Verify filters against seeded data. |
| 4 | Duplicate association prevention. | Not Started | Verify unique campaign-company pair. |
| 5 | Campaign performance calculations. | Not Started | Formula and zero-denominator tests. |
| 6 | Role-based access. | Not Started | Marketing/Admin and read-only scopes. |

**Deliverables:** Campaign management, targeting, associations and metrics.  
**Exit criteria:** Marketing Managers can create campaigns and identify matching companies from database records.

---

## M8 — Analytics Dashboard

**Objective:** Provide a centralized view of business performance.  
**Milestone status:** Not Started

### Backend tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Create analyticsService.js using MongoDB aggregation pipelines. | Not Started | Centralize dashboard calculations and scope filters. |
| 2 | Total companies. | Not Started | Count active, non-archived companies. |
| 3 | Total contacts. | Not Started | Count active, non-archived contacts. |
| 4 | Total leads. | Not Started | Count non-archived leads. |
| 5 | High-intent companies. | Not Started | Count companies classified High. |
| 6 | Active campaigns. | Not Started | Count campaigns with Active status. |
| 7 | Converted leads. | Not Started | Count Converted leads. |
| 8 | Conversion rate. | Defined in M0 | Converted / all non-archived leads × 100; zero-safe. |
| 9 | Revenue pipeline. | Defined in M0 | Sum estimatedValue for open leads, excluding Converted/Lost. |

### Frontend tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Dashboard layout. | Not Started | Implement UI_WIREFRAMES.md dashboard. |
| 2 | Summary metric cards. | Not Started | Display scoped API metrics. |
| 3 | Leads by status chart. | Not Started | Real aggregation result. |
| 4 | Companies by industry chart. | Not Started | Real aggregation result. |
| 5 | Monthly lead generation chart. | Not Started | Time-series aggregation. |
| 6 | Campaign performance chart. | Not Started | Supported campaign metrics only. |
| 7 | High-intent company list. | Not Started | Scoped high-intent accounts. |
| 8 | Sales representative performance. | Not Started | Scoped team/own performance. |

### Important requirements
| # | Requirement | Status | Description |
|---:|---|---|---|
| 1 | Use actual database records. | Defined in M0 | No hardcoded business metrics. |
| 2 | Avoid hardcoded dashboard numbers. | Defined in M0 | All figures API-backed. |
| 3 | Respect user permissions. | Defined in M0 | Apply same scope rules to aggregation. |
| 4 | Optimize aggregation queries. | Not Started | Index review and explain-plan review. |
| 5 | Handle empty datasets. | Defined in M0 | Return zeros/empty chart series. |
| 6 | Support appropriate loading and error states. | Not Started | Frontend state handling. |

**Deliverables:** Analytics API, dashboard, database-backed charts and role-aware results.  
**Exit criteria:** Metrics reflect stored data and enforce user scope.

---

## M9 — Tasks and Notifications

**Objective:** Implement follow-up management and real-time notifications.  
**Milestone status:** Not Started

### 9.1 Task Management

**Backend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Create task. | Not Started | Validate task and references. |
| 2 | Retrieve tasks. | Not Started | Scoped task list. |
| 3 | Update task. | Not Started | Update allowed fields/status. |
| 4 | Assign task. | Not Started | Enforce team/role scope. |
| 5 | Update task status. | Not Started | Apply Open/In Progress/Completed/Cancelled. |
| 6 | Filter by assignee, due date, and status. | Not Started | Validated query filters. |

**Frontend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Task listing. | Not Started | Scoped task table/list. |
| 2 | Task creation form. | Not Started | Validated task form. |
| 3 | Task assignment. | Not Started | Permitted assignees only. |
| 4 | Due-date display. | Not Started | Localized due date and overdue state. |
| 5 | Status management. | Not Started | Valid task status actions. |

### 9.2 Notification Management

**Backend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Create notification. | Not Started | Central notification service. |
| 2 | Persist notification. | Not Started | Save to MongoDB before emit. |
| 3 | Retrieve user notifications. | Not Started | Current-user-only query. |
| 4 | Mark notification as read. | Not Started | Update own notification and readAt. |
| 5 | Implement authenticated Socket.IO connections. | Not Started | Verify session and derive user room server-side. |
| 6 | Emit notifications to authorized users. | Not Started | Emit only after persistence. |

**Frontend**
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Notification list. | Not Started | Retrieve persisted notifications. |
| 2 | Notification indicator. | Not Started | Show unread count. |
| 3 | Real-time notification updates. | Not Started | Subscribe to authenticated socket events. |
| 4 | Read/unread state. | Not Started | Sync state with API. |

### Notification triggers
| # | Trigger | Status | Description |
|---:|---|---|---|
| 1 | High-intent company identified. | Defined in M0 | Notify authorized owner/team. |
| 2 | Lead assigned. | Defined in M0 | Notify new assignee. |
| 3 | Follow-up approaching its due date. | Defined in M0 | Notify task assignee. |
| 4 | Lead status changed. | Defined in M0 | Notify relevant permitted users. |
| 5 | Campaign target reached. | Defined in M0 | Notify campaign owner/marketing manager. |

### Testing
| # | Test | Status | Description |
|---:|---|---|---|
| 1 | Task assignment. | Not Started | Validate allowed assignees. |
| 2 | Task status updates. | Not Started | Validate state changes. |
| 3 | Notification persistence. | Not Started | Notification survives reconnect. |
| 4 | Socket authentication. | Not Started | Reject unauthenticated socket. |
| 5 | User-specific notification delivery. | Not Started | No cross-user room access. |
| 6 | Notification retrieval after reconnecting. | Not Started | Fetch persisted records. |

**Deliverables:** Task management, persistent notifications and real-time delivery.  
**Exit criteria:** Users manage tasks and receive only authorized notifications.

---

## M10 — Testing and Quality Assurance

**Objective:** Verify reliability, security and correctness.  
**Milestone status:** Not Started

### Backend testing
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Unit testing for services. | Not Started | Test business logic independently. |
| 2 | API integration testing. | Not Started | Test routes and persistence. |
| 3 | Model validation testing. | Not Started | Required fields, enums, indexes and references. |
| 4 | Authentication testing. | Not Started | Login, refresh, logout and session revocation. |
| 5 | Authorization testing. | Not Started | Role and record scope matrix. |
| 6 | Error-handling testing. | Not Started | Consistent error contract. |
| 7 | Intent scoring testing. | Not Started | Weights, window, repeat caps and boundaries. |
| 8 | Analytics calculation testing. | Not Started | Metrics and zero denominators. |

### Frontend testing
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Component testing. | Not Started | Core reusable UI components. |
| 2 | Form validation. | Not Started | Required fields and invalid values. |
| 3 | Routing and protected pages. | Not Started | Authentication and role routes. |
| 4 | API integration. | Not Started | Request/response behavior. |
| 5 | Loading and error states. | Not Started | Empty, loading, success and failure. |
| 6 | Responsive layout. | Not Started | Desktop/tablet/mobile. |
| 7 | Role-based navigation. | Not Started | Correct links per role. |

### End-to-end testing
| # | Workflow step | Status | Description |
|---:|---|---|---|
| 1 | Admin creates users. | Not Started | Admin provisioning. |
| 2 | User logs in. | Not Started | Cookie/session established. |
| 3 | Admin or authorized user creates a company. | Not Started | Company record saved. |
| 4 | Contacts and leads are associated with the company. | Not Started | References valid. |
| 5 | Visitor activity is submitted from the demonstration ERP website. | Not Started | Demo token and events accepted. |
| 6 | Activity is stored. | Not Started | Immutable event record. |
| 7 | Intent score is calculated. | Not Started | Recalculation from activity. |
| 8 | High-intent company is identified. | Not Started | Classification updated. |
| 9 | Authorized user receives a notification. | Not Started | Persisted and emitted. |
| 10 | Marketing manager creates a campaign. | Not Started | Campaign saved. |
| 11 | Matching companies are associated with the campaign. | Not Started | Unique associations. |
| 12 | Dashboard reflects the latest data. | Not Started | Metrics updated. |
| 13 | Sales representative manages assigned leads and tasks. | Not Started | Assignment scope enforced. |

### Security testing
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Unauthorized API requests. | Not Started | Missing/invalid auth. |
| 2 | Invalid JWT. | Not Started | Signature, expiry and issuer validation. |
| 3 | Role escalation attempts. | Not Started | User cannot alter own role. |
| 4 | Record ownership violations. | Not Started | Cross-user/team access denied. |
| 5 | Invalid input. | Not Started | Injection and schema validation cases. |
| 6 | Sensitive data exposure. | Not Started | No hashes, secrets or private fields in responses. |
| 7 | Environment secret exposure. | Not Started | Git and build artifact checks. |

**Exit criteria:** Critical workflows pass, authorization is enforced and no critical defects remain.

---

## M11 — Deployment and Documentation

**Objective:** Prepare stable deployment.  
**Milestone status:** Not Started

### Deployment tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Configure production environment variables. | Not Started | Secure production secrets/configuration. |
| 2 | Deploy React frontend. | Not Started | Deploy frontend hosting target. |
| 3 | Deploy Express backend. | Not Started | Deploy API service. |
| 4 | Configure MongoDB Atlas. | Not Started | Production database and access rules. |
| 5 | Configure production CORS. | Not Started | Allow only deployed frontend origins. |
| 6 | Configure frontend API base URL. | Not Started | Point frontend to production API. |
| 7 | Configure Socket.IO connectivity. | Not Started | Verify websocket/polling and origin settings. |
| 8 | Verify database connectivity. | Not Started | Production health checks. |
| 9 | Verify authentication in production. | Not Started | Secure cookies and refresh flow. |
| 10 | Test all major workflows. | Not Started | Smoke and regression tests. |
| 11 | Configure appropriate logging and error monitoring. | Not Started | No sensitive data in logs. |

### Documentation tasks
| # | Task | Status | Description |
|---:|---|---|---|
| 1 | Complete README. | Not Started | Overview, features, architecture and setup. |
| 2 | Add installation instructions. | Not Started | Reproducible local setup. |
| 3 | Document environment variables. | Not Started | Explain names and safe configuration. |
| 4 | Document API endpoints. | Not Started | Request/response and auth requirements. |
| 5 | Document database collections. | Not Started | Fields, references and indexes. |
| 6 | Add architecture reference. | Done | ARCHITECTURE.md exists; update after implementation changes. |
| 7 | Add implementation plan. | Done | IMPLEMENTATION_PLAN.md exists. |
| 8 | Add screenshots where useful. | Not Started | Capture final real application screens. |

**Deliverables:** Deployed application, production configuration, installation/API docs and walkthrough.  
**Exit criteria:** Deployed core workflow works and another developer can run it from docs.

---

## M12 — Optional AI Integration

**Objective:** Add AI extensions only after the core application is complete and tested.  
**Milestone status:** Not Started / Optional

### Suggested order
| # | Feature | Status | Description |
|---:|---|---|---|
| 1 | AI Account Summary. | Not Started | Summarize permitted company activity. |
| 2 | AI Sales Assistant. | Not Started | Suggest next actions from authorized data. |
| 3 | Natural Language Search. | Not Started | Convert natural language to validated filters. |
| 4 | AI Campaign Generator. | Not Started | Draft campaign content from authorized context. |
| 5 | Advanced Intent Scoring. | Not Started | Explore additional signals after baseline scoring is validated. |

### Implementation rules
| # | Rule | Status | Description |
|---:|---|---|---|
| 1 | Keep AI calls in a dedicated service layer. | Defined in architecture | Do not mix provider calls into controllers. |
| 2 | Keep API keys on the backend. | Defined in architecture | Never expose keys to frontend. |
| 3 | Validate generated output. | Defined in architecture | Treat model output as untrusted. |
| 4 | Enforce authorization before retrieving business data. | Defined in M0 | Reuse backend permission scope. |
| 5 | Handle external provider failures. | Defined in architecture | Graceful degradation. |
| 6 | Keep the application functional when AI is unavailable. | Defined in architecture | AI is optional, never a core dependency. |

**Exit criteria:** AI features are isolated and cannot bypass security or business rules.

---

## Current project snapshot

| Area | Current status | Notes |
|---|---|---|
| Architecture | Done | Approved architecture document exists. |
| Implementation plan | Done | Milestones M0–M12 and task breakdown exist. |
| M0 requirements | Done | Finalized in M0_REQUIREMENTS.md. |
| Role-permission matrix | Done | Finalized in ROLE_PERMISSION_MATRIX.md. |
| UI wireframes | Done | Low-fidelity structure in UI_WIREFRAMES.md. |
| Application source code | Not Started | No frontend/backend implementation is tracked in this repository yet. |
| M1 project setup | Not Started | Next milestone. |

**Progress rule:** Do not mark a coding task Done based only on a design decision. Record a commit/PR and, where relevant, test evidence. M0 decisions may be marked Defined/Done while their implementation tasks in later milestones remain Not Started.

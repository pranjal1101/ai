# MarketPulse — Implementation Progress

**Repository:** pranjal1101/ai  
**Progress document:** Single source for module-wise task status  
**Reference:** `IMPLEMENTATION_PLAN.md`  
**Last updated:** 13 December 2026

## Status meaning

- **Done (planning):** The requirement, rule, or design decision has been completed and documented. It does not mean application code exists.
- **Done:** The task has been implemented and verified.
- **Pending:** The task has not been completed yet.
- **In Progress:** Work has started but is not complete.

**Important:** This document records progress only. `ARCHITECTURE.md` and `IMPLEMENTATION_PLAN.md` remain unchanged. M1–M10 are implemented, reviewed and merged. M11 deployment preparation is in progress; production deployment requires external hosting/database account setup and secrets.

---

## M0 — Requirement Finalization and Technical Planning

**Status:** Done (planning)

**Objective:** Convert the approved architecture into clear, implementable requirements.

### Tasks

1. **Review the approved architecture document. — Done (planning)**  
   Reviewed the modular-monolith MERN architecture, backend layers, application roles, main business modules, database entities, API flow, security approach, activity tracking, intent scoring, campaign management, analytics, tasks and notifications. Used it as the baseline for the requirements decisions below.

2. **Finalize functional requirements for each module. — Done (planning)**  
   Defined the expected behavior and key rules for authentication and users, companies, contacts, leads, website activity, intent scoring, campaigns, analytics, tasks, notifications, API validation and error handling. Clarified what the first release includes and what remains outside its scope.

3. **Define user roles and permissions. — Done (planning)**  
   Defined four roles: Admin, Sales Manager, Sales Representative and Marketing Manager. Documented the access boundaries: Admin has system-wide access; Sales Managers work within their permitted team scope; Sales Representatives work with assigned records; Marketing Managers manage campaigns and their permitted target-account data. Backend authorization must enforce these limits, not just frontend navigation.

4. **Finalize database fields and relationships. — Done (planning)**  
   Defined the first-release collections: User, AuthSession, Company, Contact, Lead, Activity, Campaign, CampaignAccount, Task and Notification. Specified their main fields, ObjectId references, timestamps and key unique indexes. Defined relationships including Company-to-Contacts/Leads/Activities, Contact-to-Leads, User-to-assigned records and the many-to-many Campaign-to-Company relationship through CampaignAccount.

5. **Define lead statuses and company statuses. — Done (planning)**  
   Defined company statuses as Prospect, Customer and Inactive. Defined lead statuses as New, Contacted, Qualified, Proposal, Converted and Lost, including allowed transitions. Reopening a Lost lead requires a reason; Converted is terminal for ordinary users. Status changes must be validated and auditable.

6. **Finalize activity event types. — Done (planning)**  
   Defined the supported event types: homepage_visit, product_page_visit, pricing_page_visit, brochure_download, contact_form_submission and repeated_visit. Each accepted event must carry the required company token/identity, visitor and session identifiers, event data, timestamp and idempotency key. Duplicate events must not be counted twice.

7. **Define the intent scoring calculation and normalization strategy. — Done (planning)**  
   Defined a rolling 30-day scoring window. Weights are homepage visit +5, product page visit +10, pricing page visit +20, brochure download +15, contact form submission +30 and repeated visit +10. The raw weighted total is capped to an integer score from 0 to 100. Classifications are Low (0–39), Medium (40–69) and High (70–100). Repeat-visit bonuses have distinct-session rules and a per-visitor cap. No time decay is used in the first release. Scoring must be recalculated deterministically from stored Activity records.

8. **Define campaign performance metrics. — Done (planning)**  
   Defined target companies, associated companies, campaign leads, converted leads, conversion rate and open pipeline, including their source records and zero-denominator behavior. Metrics such as impressions, clicks, email opens and delivered messages are excluded unless a future integration supplies those events.

9. **Define the company identification mechanism for the demonstration ERP website. — Done (planning)**  
   Selected an explicit demo-company selection flow. The demonstration website obtains a server-issued opaque token for the selected seeded company and sends it with activity events. The backend validates the token before associating activity. IP-based identification, visitor fingerprinting and claims of identifying anonymous real-world companies are excluded.

10. **Prepare initial UI wireframes. — Done (planning)**  
    Prepared low-fidelity screen layouts for the main application areas, including the dashboard, company/contact/lead views, campaigns, tasks and notifications, plus the demonstration tracking flow. These are structural wireframes, not implemented frontend screens.

### M0 result

The requirements and design decisions needed to start implementation are documented. This completes M0 at the planning level only. The actual application, API, database models, UI and automated tests are still pending.

---

## M1 — Project Initialization and Environment Setup

**Status:** Done

**Objective:** Establish a clean and maintainable development environment.

### Backend tasks

1. Initialize Node.js project. — Done
2. Install Express.js. — Done
3. Install Mongoose. — Done
4. Install dotenv. — Done
5. Install cors. — Done
6. Install bcrypt and JWT dependencies. — Done (installed; authentication implementation remains M3)
7. Install Socket.IO. — Done (installed and server setup initialized; authenticated notification behavior remains M9)
8. Configure development scripts. — Done
9. Create the backend folder structure. — Done
10. Create `.env.example`. — Done

### Frontend tasks

1. Initialize React using Vite. — Done
2. Install React Router. — Done
3. Install Axios. — Done
4. Install the selected UI and styling dependencies. — Done (initial CSS foundation and design tokens configured)
5. Install the charting library. — Done
6. Create the frontend folder structure. — Done
7. Configure application routing. — Done (initial routing setup)

### Repository tasks

1. Initialize Git. — Done (repository level; this GitHub repository is already initialized and contains commits).
2. Create a `.gitignore`. — Done
3. Add README documentation. — Done (M1 setup and run instructions)
4. Define the branch and commit conventions. — Done
5. Create the initial project commit. — Done (repository already has an initial commit; the MarketPulse application source is still not implemented).

### M1 completion evidence

- Backend startup and development scripts were reported successful.
- `GET /api/health` returned HTTP 200.
- Frontend Vite startup and production build were reported successful.
- Lint completed with zero warnings and errors.
- Browser connectivity, backend-disconnected, retry and invalid health-payload states were checked.
- No uncaught browser JavaScript exceptions were reported.
- Environment examples were added; secrets, `node_modules` and build output were not tracked.
- These runtime checks were reported by the implementation environment and were not independently rerun during this progress update.

**M1 result:** Project initialization and environment setup are implemented, reviewed and merged through PR #5.

---

## M2 — Database and Backend Foundation

**Status:** Done

**Objective:** Establish the MongoDB connection and reusable backend infrastructure.

### Database configuration
1. Configure MongoDB connection. — Done
2. Implement database connection handling and startup failure handling. — Done
3. Create initial Mongoose schemas. — Done

### Backend infrastructure
1. Configure Express middleware, JSON parsing and CORS. — Done
2. Create centralized error handling. — Done
3. Create reusable asynchronous error handling. — Done
4. Create a consistent API response structure. — Done
5. Implement request validation. — Done
6. Configure API route registration. — Done

### Initial database models
1. User. — Done
2. Company. — Done
3. Contact. — Done
4. Lead. — Done
5. Activity. — Done
6. Campaign. — Done
7. CampaignAccount. — Done
8. Task. — Done
9. Notification. — Done

### M2 completion evidence
- MongoDB connection is established before the HTTP server starts; startup failures are handled.
- Graceful shutdown closes Socket.IO, HTTP and MongoDB connections.
- All nine initial Mongoose models and their documented relationships/indexes are implemented.
- Test cleanup is isolated to verified test databases and model connections; no whole-database drop is used.
- Backend `npm test`: 29 passed, 0 failed across 16 suites. Results were reported by the implementation environment.
- Reviewed and merged through [PR #7](https://github.com/pranjal1101/ai/pull/7). Merge commit: `43e171088eda7ab795ec38ea690f9beb56fac734`.

**M2 result:** Database connectivity, backend infrastructure, all nine initial models and regression verification are implemented, reviewed and merged.

---

## M3 — Authentication and Authorization

**Status:** Done

**Objective:** Implement secure user authentication and role-based access control.

### Backend tasks
1. Implement user registration and bcrypt password hashing. — Done
2. Implement login and JWT issuance. — Done
3. Implement authentication middleware. — Done
4. Implement role-based authorization middleware. — Done
5. Implement current-user endpoint. — Done
6. Implement logout and token lifecycle handling. — Done
7. Enforce record-level permissions. — Done

### Roles
1. Admin. — Done
2. Sales Manager. — Done
3. Sales Representative. — Done
4. Marketing Manager. — Done

### Frontend tasks
1. Create registration and login pages. — Done
2. Implement AuthContext. — Done
3. Implement protected routes. — Done
4. Implement role-based navigation. — Done
5. Handle authentication errors and expired sessions. — Done

### Testing
1. Valid login and invalid password. — Done
2. Duplicate email. — Done
3. Missing, invalid and expired authentication token. — Done
4. Unauthorized role access. — Done
5. Cross-user and record-level access restrictions. — Done

### M3 completion evidence
- Record-level policies cover Company, Lead, Contact, Activity and CampaignAccount access; CampaignAccount access requires permission to both related records.
- Regression tests cover allowed and denied access, role restrictions and missing/invalid relationships.
- Backend `npm test`: 41 passed, 0 failed across 21 suites. Frontend `npm test`: 3 passed. Lint: 0 warnings/errors. Production build successful. Results were reported by the implementation environment.
- Reviewed and merged through [PR #8](https://github.com/pranjal1101/ai/pull/8).

**M3 result:** Authentication, protected frontend routing, role-based access and record-level authorization are implemented, reviewed and merged.

---

## M4 — Core CRM Modules

**Status:** Done

**Objective:** Implement database-backed Company, Contact and Lead management.

### 4.1 Company Management
**Backend**
1. Create, retrieve, update and archive companies. — Done
2. Implement search, filtering, sorting and pagination. — Done
3. Enforce record-level permissions. — Done

**Frontend**
1. Company listing and details pages. — Done
2. Add and edit company forms. — Done
3. Search, filtering and pagination. — Done

### 4.2 Contact Management
**Backend**
1. Create, retrieve, update and delete contacts. — Done
2. Associate contacts with companies and validate access. — Done
3. Preserve Contact–Company–Lead relationship integrity. — Done

**Frontend**
1. Contact listing and details. — Done
2. Add and edit contact forms. — Done
3. Company association. — Done

### 4.3 Lead Management
**Backend**
1. Create, retrieve and update leads. — Done
2. Associate leads with companies and contacts. — Done
3. Implement assignment and role restrictions. — Done
4. Implement validated status transitions and auditable status history. — Done
5. Implement filtering, search and pagination. — Done

**Frontend**
1. Lead listing and details. — Done
2. Lead creation and editing. — Done
3. Lead assignment interface. — Done
4. Status management and status history display. — Done
5. Filtering by status and assignee. — Done

### M4 completion evidence
- Backend integration tests: 45 passed, 0 failed across 25 suites.
- Frontend tests: 6 passed, 0 failed. Lint: 0 warnings/errors across 36 files. Production build successful. Results were reported by the implementation environment.
- Lead status history is stored separately from editable notes; invalid transitions and unauthorized assignment are rejected.
- Follow-up correction prevents changing a Contact's company while a Lead references that Contact; regression tests cover linked/unlinked contacts, unrelated updates, unchanged company IDs and authorization.
- Core CRM implementation reviewed and merged through [PR #9](https://github.com/pranjal1101/ai/pull/9), merge commit `8a32f0f621b6fbc607c905e6b5a6448c1be8a49c`.
- Contact-company integrity correction reviewed and merged through [PR #10](https://github.com/pranjal1101/ai/pull/10), merge commit `722079d5e390b96bc86721fdc5a990194e1d29d8`.

**M4 result:** Company, Contact and Lead management, frontend integration, permission checks and relationship integrity corrections are implemented, reviewed and merged.

---

## M5 — Website Activity Tracking

**Status:** Done

**Objective:** Capture visitor interactions from the demonstration ERP website.

### Backend tasks

1. Define the activity event schema. — Defined in M0; implemented and verified.
2. Create the activity API. — Done
3. Implement event validation. — Done
4. Implement activity persistence. — Done
5. Add event timestamps. — Done
6. Implement duplicate-event protection using idempotency keys. — Done
7. Associate accepted events with the appropriate demonstration company identity. — Flow defined in M0; implemented and verified.

### Supported events

1. Homepage visit. — Defined in M0; implemented and verified.
2. Product page visit. — Defined in M0; implemented and verified.
3. Pricing page visit. — Defined in M0; implemented and verified.
4. Brochure download. — Defined in M0; implemented and verified.
5. Contact form submission. — Defined in M0; implemented and verified.
6. Repeated visit. — Defined in M0; implemented and verified.

### ERP website tasks

1. Create or configure the demonstration website. — Done
2. Integrate the activity tracking API. — Done
3. Generate visitor and session identifiers. — Done
4. Submit events when supported actions occur. — Done
5. Handle API failures without breaking normal website interactions. — Done

### Testing

1. Verify each event type. — Done
2. Verify invalid event rejection. — Done
3. Verify duplicate event protection. — Done
4. Verify correct company association. — Done
5. Verify activity timestamps. — Done

### M5 completion evidence
- Public activity ingestion validates the six supported event types, verifies server-issued company session tokens, uses server timestamps and protects against duplicate events with idempotency keys.
- The separate demo ERP website records visitor/session activity for homepage, product, pricing, brochure and contact-form interactions; tracking failures do not break normal website interactions.
- Authenticated company activity history and the Company detail activity UI are implemented with record-level authorization.
- Stable demo-company identity is enforced through a unique partial `demoKey` index. Seeder, listing, token issuance and activity validation resolve companies by `demoKey`, not display name; CRM create/update cannot forge or alter it.
- Regression tests cover duplicate event handling, invalid tokens/payloads, authorization, duplicate company names, repeated seeding, company renames and correct activity association.
- Backend tests: 50 passed across 29 suites. Frontend tests: 7 passed. Demo ERP tests: 2 passed. Frontend and demo ERP lint/build checks passed. Results were reported by the implementation environment and were not independently rerun during this progress update.
- Reviewed and merged through [PR #11](https://github.com/pranjal1101/ai/pull/11), merge commit `11597704271fce3c0a2df50ca86e56d585ad0709`.

**M5 result:** Website activity tracking, demo ERP integration, authenticated activity history, stable demo-company identity and regression verification are implemented, reviewed and merged.

---

## M6 — Buying Intent Scoring Engine

**Status:** Done

**Objective:** Convert recorded website activity into company-level buying intent scores.

### Backend tasks

1. Create `intentScoringService.js`. — Done
2. Define activity weights. — Defined in M0; implementation Done.
3. Implement activity aggregation. — Done
4. Implement score normalization. — Formula defined in M0; implementation Done.
5. Implement intent classification. — Thresholds defined in M0; implementation Done.
6. Update the company intent score. — Done
7. Implement score recalculation. — Done
8. Add duplicate-event safeguards. — Rules defined in M0; implementation Done.
9. Expose score breakdown through the company API. — Done

### Initial scoring rules

1. Homepage visit: +5. — Defined in M0; implementation Done.
2. Product page visit: +10. — Defined in M0; implementation Done.
3. Pricing page visit: +20. — Defined in M0; implementation Done.
4. Brochure download: +15. — Defined in M0; implementation Done.
5. Contact form submission: +30. — Defined in M0; implementation Done.
6. Repeated visit: +10. — Defined in M0; implementation Done.

### Intent classification

1. Score 0–39: Low. — Defined in M0; implementation Done.
2. Score 40–69: Medium. — Defined in M0; implementation Done.
3. Score 70–100: High. — Defined in M0; implementation Done.

### Frontend tasks

1. Display intent score. — Done
2. Display intent classification. — Done
3. Display activity history. — Done4. Display score breakdown. — Done
5. Add intent filters to company listing. — Done

### Testing

1. Verify each activity weight. — Done
2. Verify normalization boundaries. — Done
3. Verify classification boundaries. — Done
4. Verify repeated events. — Done
5. Verify recalculation consistency. — Done
6. Verify that the final score remains between 0 and 100. — Done

### M6 completion evidence
- Deterministic rolling 30-day scoring uses the approved event weights, score cap, classifications and distinct-session repeated-visit rules.
- Score refresh is integrated with activity ingestion/retries and company listing filters; bounded keyset batches and stale-write protection prevent unbounded loads and stale score overwrites.
- Authorized score breakdown and Admin-only recalculation endpoints are implemented; company listing and detail pages display scores, classifications, filters and breakdowns.
- Regression coverage includes score boundaries, repeat caps, idempotency, aging, scoped refresh, multi-batch processing and concurrent stale-write protection.
- Backend tests: 59 passed across 32 suites; frontend: 8 passed; demo ERP: 2 passed. Lint and production builds reported successful by the implementation environment; not independently rerun during this progress update.
- Reviewed and merged through [PR #12](https://github.com/pranjal1101/ai/pull/12), merge commit `3d105359b3836426260f6a96e3f040135dab8f23`.

**M6 result:** Buying intent scoring, company score UI, refresh safeguards and regression verification are implemented, reviewed and merged.

---

## M7 — Campaign Management

**Status:** Done

**Objective:** Allow Marketing Managers to create campaigns, define target audiences and track campaign outcomes.

### Backend tasks

1. Create campaign. — Done
2. Retrieve campaigns. — Done
3. Update campaigns. — Done
4. Manage campaign status. — Done
5. Implement dynamic target filters. — Done
6. Retrieve matching companies. — Done
7. Associate companies with campaigns. — Done
8. Prevent duplicate campaign-company associations. — Done
9. Calculate campaign performance metrics. — Done

### Targeting criteria

1. Industry. — Done
2. Location. — Done
3. Company size. — Done
4. Minimum intent score. — Done (reuses M6 intent scores)

### Frontend tasks

1. Campaign listing page. — Done
2. Create campaign form. — Done
3. Edit campaign form. — Done
4. Target audience configuration. — Done
5. Matching company listing. — Done
6. Campaign details page. — Done
7. Campaign performance display. — Done

### Testing

1. Campaign creation and validation. — Done
2. Invalid filter validation. — Done
3. Dynamic company filtering. — Done
4. Duplicate association prevention. — Done
5. Campaign performance calculations. — Done
6. Role-based and cross-record access. — Done

### M7 completion evidence

- Campaign CRUD, status management, audience preview and targeting by industry, location, company size and minimum intent score are implemented.
- Campaign-company associations reuse CampaignAccount, validate access to both records and prevent duplicates.
- Campaign performance is calculated from associated companies and their related contacts, activities and leads; these are account-associated metrics, not externally attributed email/ad engagement.
- Campaign listing, create/edit forms, audience preview, campaign detail, association management and performance UI are implemented.
- Campaign schema adds the approved target company-size criterion; campaign statuses reuse the existing lifecycle values.
- Backend campaign tests are included in the combined M7/M8 suite. Backend: 63 passed across 34 suites; frontend: 9 passed; demo ERP: 2 passed. Frontend lint/build and demo ERP lint/build reported successful by the implementation environment. These results were not independently rerun during this progress update.
- Reviewed and merged through [PR #13](https://github.com/pranjal1101/ai/pull/13), merge commit `48725eac065b2708f68f3d56dd306e82c53af4b7`.

**M7 result:** Campaign management, audience targeting, company associations, performance metrics and frontend workflows are implemented, reviewed and merged.

---

## M8 — Analytics Dashboard

**Status:** Done

**Objective:** Provide a centralized, database-driven view of business performance with role-aware data visibility.

### Backend tasks

1. Create `analyticsService.js` using MongoDB aggregation pipelines. — Done
2. Calculate total companies. — Done
3. Calculate total contacts. — Done
4. Calculate total leads. — Done
5. Calculate high-intent companies. — Done
6. Calculate active campaigns. — Done
7. Calculate converted leads. — Done
8. Calculate conversion rate. — Done
9. Calculate revenue pipeline. — Done

### Frontend tasks

1. Dashboard layout. — Done
2. Summary metric cards. — Done
3. Leads by status chart. — Done
4. Companies by industry chart. — Done
5. Monthly lead generation chart. — Done
6. Campaign performance chart. — Done
7. High-intent company list. — Done
8. Sales representative performance. — Done

### Important requirements

1. Use actual database records. — Done
2. Avoid hardcoded dashboard numbers. — Done
3. Respect user permissions in backend aggregation scopes. — Done
4. Optimize aggregation queries. — Done (MongoDB aggregation pipelines and scoped queries)
5. Handle empty datasets. — Done
6. Support appropriate loading and error states. — Done

### M8 completion evidence

- Dashboard summary metrics and six required visualizations are backed by MongoDB records and aggregation pipelines.
- Role-aware scopes are implemented for Admin, Sales Representative and Marketing Manager. Sales Manager analytics fail closed until an explicit team/representative mapping exists; no organizational mapping fields were invented.
- High-intent company results reuse M6 intent scoring; campaign performance reuses M7 campaign calculations.
- Frontend dashboard includes summary cards, charts, high-intent company list, refresh behavior and loading/error/empty states.
- Backend analytics tests are included in the combined M7/M8 suite. Backend: 63 passed across 34 suites; frontend: 9 passed; demo ERP: 2 passed. Frontend lint/build and demo ERP lint/build reported successful by the implementation environment. These results were not independently rerun during this progress update.
- Reviewed and merged through [PR #13](https://github.com/pranjal1101/ai/pull/13), merge commit `48725eac065b2708f68f3d56dd306e82c53af4b7`.

**M8 result:** Database-backed analytics, six visualizations, role-aware aggregation scopes and dashboard UI are implemented, reviewed and merged.

---

## M9 — Tasks and Notifications

**Status:** Done

**Objective:** Implement follow-up management and user-specific real-time notifications.

### Implemented
- Task create, list, detail, update, assignment and status APIs.
- Task filtering, pagination, due-date and overdue handling, and role-aware access.
- Persistent user notifications with list, mark-one-read and mark-all-read endpoints.
- Authenticated Socket.IO connections with server-controlled per-user rooms; arbitrary room subscriptions are rejected.
- Notification triggers for high-intent companies, lead assignment, lead status changes and approaching task follow-ups.
- Follow-up scheduler starts with the backend and stops during graceful shutdown.
- Campaign-target notifications remain intentionally disabled because the approved Campaign model has no target threshold; no threshold was invented.
- Frontend task and notification pages, navigation, real-time notification context, and read/unread state.

### M9 verification
- Backend task/notification regression tests and frontend helper tests were added.
- Complete M1–M9 end-to-end workflow and security tests were added in M10.
- Reviewed and merged through [PR #14](https://github.com/pranjal1101/ai/pull/14), merge commit `9c4002d4cc90657d41c6597ef80454a4be04ff0a`.

**M9 result:** Task management and persistent, authenticated user notifications are implemented and merged. Production runtime verification remains part of M11.

## M10 — Testing and Quality Assurance

**Status:** Done (automated test coverage implemented; final CI run pending)

**Objective:** Verify reliability, security and the complete application workflow.

### Implemented QA coverage
- Backend unit and integration tests across database foundation, authentication, authorization, CRM, activity tracking, intent scoring, campaigns, analytics, tasks and notifications.
- Dedicated end-to-end test exercises the complete M1–M9 workflow using MongoDB, HTTP APIs and authenticated Socket.IO polling.
- Security regression coverage includes unauthenticated protected routes, privilege-escalation attempts, invalid JWT handling, malformed JSON, CSRF origin rejection and safe error serialization.
- Test database helpers require a dedicated test database name and clear only explicitly supplied model collections; they do not drop the entire database.
- Frontend helper tests cover auth/role navigation, CRM utilities, task validation/filtering, notification deduplication and socket URL handling.

### Verification status
- Historical module test counts are recorded in their respective sections above and were reported by the implementation environment.
- The complete test suite has not been independently rerun in this environment.
- A GitHub Actions workflow has been added on the M11 branch to run backend tests against MongoDB and frontend/demo ERP tests, lint and production builds on pull requests to main.
- M10 is considered implemented and merged through [PR #14](https://github.com/pranjal1101/ai/pull/14); the new CI run must pass before release sign-off.

**M10 result:** Automated QA coverage and end-to-end/security regression tests are implemented and merged. Final green CI evidence is pending.

## M11 — Deployment and Documentation

**Status:** In Progress (deployment configuration and guide prepared; live deployment pending)

### Added on the deployment branch
- GitHub Actions CI workflow for backend tests, frontend tests/lint/build and demo ERP tests/lint/build.
- Render Blueprint for the Express API with health check and generated secrets.
- Vercel SPA rewrites for the main frontend and demo ERP.
- `DEPLOYMENT.md` with MongoDB Atlas, Render and Vercel setup, environment variables, cookies/CORS/Socket.IO checks and production smoke tests.

### Still required for live production
1. Create/configure the MongoDB Atlas production database and credentials.
2. Create the Render service from `render.yaml`.
3. Deploy the main frontend and demo ERP as separate Vercel projects.
4. Set exact frontend/demo origins and production API URL in provider dashboards.
5. Configure production cookies and verify browser support for the chosen domain arrangement.
6. Bootstrap the first Admin securely and rotate/remove the bootstrap token.
7. Run production smoke tests for authentication, CRM, tracking, intent, campaigns, analytics, tasks and notifications.
8. Confirm CI is green and add screenshots/API documentation if needed.

**M11 result:** Repository deployment configuration and instructions are prepared. The application is not yet live; provider account access, production secrets and smoke-test evidence are required.

## M12 — Optional AI Integration

**Status:** Pending (Optional; starts only after the core application is complete and tested)

**Objective:** Introduce AI features without affecting the reliability of core CRM functionality.

### Suggested order

1. AI Account Summary. — Pending
2. AI Sales Assistant. — Pending
3. Natural Language Search. — Pending
4. AI Campaign Generator. — Pending
5. Advanced Intent Scoring. — Pending

### Implementation rules

1. Keep AI calls in a dedicated service layer. — Defined in architecture; implementation Pending.
2. Keep API keys on the backend. — Defined in architecture; enforcement Pending.
3. Validate generated output. — Defined in architecture; implementation Pending.
4. Enforce authorization before retrieving business data. — Requirement defined in M0; enforcement Pending.
5. Handle external provider failures. — Defined in architecture; implementation Pending.
6. Keep the application functional when AI is unavailable. — Defined in architecture; verification Pending.

**Completion evidence required:** AI features remain isolated, optional and unable to bypass security or core business rules.

---

## Current overall progress

- M0: Complete at the requirements and planning level.
- M1: Complete (project initialization and environment setup).
- M2: Complete (database connection, backend infrastructure, nine initial models and regression verification).
- M3: Complete (authentication, authorization and record-level permissions).
- M4: Complete (Companies, Contacts, Leads and relationship integrity).
- M5: Complete (website activity tracking and demo ERP integration).
- M7: Complete (Campaign Management).
- M8: Complete (Analytics Dashboard).
- M9: Complete (implemented, reviewed and merged through PR #14).\n- M10: Complete (QA coverage implemented and merged; final CI run pending).\n- M11: In progress (deployment configuration and guide prepared; live provider setup and smoke tests pending).
- M12: Pending and optional.
- Application source code: M1–M10 implemented, reviewed and merged; M11 deployment preparation is on a separate branch.
- Automated tests: M2 backend (29/29), M3 backend (41/41) and frontend (3/3), M4 backend (45/45) and frontend (6/6), M5 backend (50/50), frontend (7/7) and demo ERP (2/2), M6 backend (59/59), frontend (8/8) and demo ERP (2/2), M7–M8 combined backend (63/63), frontend (9/9) and demo ERP (2/2) reported passing.
- `ARCHITECTURE.md`: Not changed.
- `IMPLEMENTATION_PLAN.md`: Not changed.

**Next step:** Review and merge the M11 deployment-preparation PR, then connect hosting/database accounts and complete production smoke tests. M12 remains optional.
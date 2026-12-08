# MarketPulse — Implementation Plan

**Project:** MarketPulse  
**Architecture:** Modular Monolith with Layered Backend  
**Technology:** MERN Stack  
**Document Type:** Software Implementation Plan  
**Status:** Proposed

---

# 1. Implementation Strategy

MarketPulse will be developed incrementally using a milestone-based implementation approach.

Each milestone must produce a working and testable part of the application before the next dependent milestone begins.

### Development principles

1. Follow the approved system architecture.
2. Implement backend functionality before integrating its frontend.
3. Keep controllers, services, models, and routes separate.
4. Complete and test one module before moving to dependent modules.
5. Implement authentication and authorization before exposing protected business data.
6. Use real database records instead of hardcoded dashboard data.
7. Keep optional AI functionality outside the core implementation.
8. Commit changes regularly and use pull requests for meaningful milestones.

### Overall development sequence

**Planning → Project Setup → Database → Authentication → CRM → Activity Tracking → Intent Scoring → Campaigns → Analytics → Tasks and Notifications → Testing → Deployment**

---

# 2. Project Milestones

| Milestone | Module | Priority |
|---|---|---|
| M0 | Requirement Finalization | Critical |
| M1 | Project Initialization | Critical |
| M2 | Database and Backend Foundation | Critical |
| M3 | Authentication and Authorization | Critical |
| M4 | Core CRM Modules | Critical |
| M5 | Website Activity Tracking | High |
| M6 | Intent Scoring Engine | High |
| M7 | Campaign Management | High |
| M8 | Analytics Dashboard | High |
| M9 | Tasks and Notifications | Medium |
| M10 | Testing and Quality Assurance | Critical |
| M11 | Deployment and Documentation | Critical |
| M12 | Optional AI Integration | Optional |

---

# 3. Detailed Implementation Phases

## M0 — Requirement Finalization and Technical Planning

**Objective:** Convert the approved architecture into clear, implementable requirements.

### Tasks

- Review the approved architecture document.
- Finalize functional requirements for each module.
- Define user roles and permissions.
- Finalize database fields and relationships.
- Define lead statuses and company statuses.
- Finalize activity event types.
- Define the intent scoring calculation and normalization strategy.
- Define campaign performance metrics.
- Define the company identification mechanism for the demonstration ERP website.
- Prepare initial UI wireframes.

### Important technical decisions

The following decisions must be finalized before implementing dependent features:

| Decision | Required outcome |
|---|---|
| User permissions | Role and record-level access matrix |
| Intent scoring | Normalization formula and scoring window |
| Company identification | Supported demonstration identification flow |
| Campaign metrics | Metric definitions and data sources |
| Authentication | JWT transport and token lifecycle |
| Lead management | Lead statuses and transition rules |

### Deliverables

- Finalized functional requirements.
- Database schema specification.
- Role-permission matrix.
- API endpoint specification.
- UI wireframes.
- Initial development backlog.

### Completion criteria

All core requirements and important business rules are sufficiently defined to begin implementation without relying on assumptions.

---

## M1 — Project Initialization and Environment Setup

**Objective:** Establish a clean and maintainable development environment.

### Backend tasks

- Initialize Node.js project.
- Install Express.js.
- Install Mongoose.
- Install dotenv.
- Install cors.
- Install bcrypt and JWT dependencies.
- Install Socket.IO.
- Configure development scripts.
- Create the backend folder structure.
- Create `.env.example`.

### Frontend tasks

- Initialize React using Vite.
- Install React Router.
- Install Axios.
- Install the selected UI and styling dependencies.
- Install the charting library.
- Create the frontend folder structure.
- Configure application routing.

### Repository tasks

- Initialize Git.
- Create a `.gitignore`.
- Add README documentation.
- Define the branch and commit conventions.
- Create the initial project commit.

### Deliverables

- Working React application.
- Working Express server.
- Initial repository structure.
- Environment configuration.
- Frontend-backend connectivity.

### Completion criteria

- Frontend starts successfully.
- Backend starts successfully.
- Backend health-check endpoint responds.
- Environment variables load correctly.
- No secrets are committed to GitHub.

---

## M2 — Database and Backend Foundation

**Objective:** Establish the database connection and reusable backend infrastructure.

### Tasks

**Database configuration**
- Configure MongoDB connection.
- Implement database connection handling.
- Configure connection failure handling.
- Create initial Mongoose schemas.

**Backend infrastructure**
- Configure Express middleware.
- Configure JSON request parsing.
- Configure CORS.
- Create centralized error handling.
- Create reusable asynchronous error handling.
- Create a consistent API response structure.
- Implement request validation.
- Configure API route registration.

**Initial database models**
- User
- Company
- Contact
- Lead
- Activity
- Campaign
- CampaignAccount
- Task
- Notification

### Deliverables

- MongoDB connection.
- Initial database models.
- Centralized error handling.
- Reusable backend utilities.
- Working API foundation.

### Completion criteria

- Application connects to MongoDB.
- Database errors are handled properly.
- Models validate required fields.
- Invalid API requests return consistent errors.
- Backend follows the approved layered architecture.

---

## M3 — Authentication and Authorization

**Objective:** Implement secure user authentication and role-based access control.

### Backend tasks

1. Implement user registration.
2. Hash passwords using bcrypt.
3. Implement login.
4. Generate JWT tokens.
5. Implement authentication middleware.
6. Implement role-based authorization middleware.
7. Implement current-user endpoint.
8. Implement logout and token lifecycle handling according to the chosen JWT transport.
9. Enforce record-level permissions.

### Roles

- Admin
- Sales Manager
- Sales Representative
- Marketing Manager

### Frontend tasks

- Create registration page.
- Create login page.
- Implement AuthContext.
- Implement protected routes.
- Implement role-based navigation.
- Handle authentication errors.
- Handle expired authentication sessions.

### Testing

- Valid login.
- Invalid password.
- Duplicate email.
- Missing authentication token.
- Expired or invalid token.
- Unauthorized role access.
- Attempted access to another user's restricted records.

### Deliverables

- Working authentication system.
- Protected API endpoints.
- Role-based frontend navigation.
- Backend authorization enforcement.

### Completion criteria

A user can authenticate successfully, and every protected backend endpoint enforces the appropriate role and record-level permissions.

---

## M4 — Core CRM Modules

**Objective:** Implement the primary CRM functionality.

Implement modules in the following order.

### 4.1 Company Management

Backend:
- Create company.
- Retrieve companies.
- Retrieve individual company details.
- Update company.
- Delete or archive company according to the data-retention decision.
- Implement search, filtering, sorting, and pagination.

Frontend:
- Company listing page.
- Company details page.
- Add company form.
- Edit company form.
- Search and filtering.
- Pagination.

### 4.2 Contact Management

Backend:
- Create contact.
- Retrieve contacts.
- Update contact.
- Delete contact.
- Associate contact with a company.

Frontend:
- Contact listing.
- Contact details.
- Add and edit contact forms.
- Company association.

### 4.3 Lead Management

Backend:
- Create lead.
- Retrieve leads.
- Update lead.
- Assign lead to sales representative.
- Update lead status.
- Associate lead with company and contact.

Frontend:
- Lead listing.
- Lead details.
- Lead creation form.
- Lead assignment interface.
- Status management.
- Filtering by status and assignee.

### Deliverables

- Functional company management.
- Functional contact management.
- Functional lead management.
- Integrated frontend and backend.
- Database-backed CRM records.

### Completion criteria

Users with the correct permissions can perform the required CRUD operations, and relationships between companies, contacts, and leads remain valid.

---

## M5 — Website Activity Tracking

**Objective:** Capture visitor interactions from the demonstration ERP website.

### Backend tasks

- Define the activity event schema.
- Create the activity API.
- Implement event validation.
- Implement activity persistence.
- Add event timestamps.
- Implement duplicate-event protection using idempotency keys.
- Associate accepted events with the appropriate demonstration company identity.

### Supported events

- Homepage visit.
- Product page visit.
- Pricing page visit.
- Brochure download.
- Contact form submission.
- Repeated visit.

### ERP website tasks

- Create or configure the demonstration website.
- Integrate the activity tracking API.
- Generate visitor and session identifiers.
- Submit events when supported actions occur.
- Handle API failures without breaking normal website interactions.

### Testing

- Verify each event type.
- Verify invalid event rejection.
- Verify duplicate event protection.
- Verify correct company association.
- Verify activity timestamps.

### Deliverables

- Activity tracking API.
- Activity database records.
- Integrated demonstration ERP website.
- Activity history for companies.

### Completion criteria

Supported visitor interactions are recorded accurately and associated with the intended demonstration company.

---

## M6 — Buying Intent Scoring Engine

**Objective:** Convert recorded website activity into company-level buying intent scores.

### Backend tasks

1. Create `intentScoringService.js`.
2. Define activity weights.
3. Implement activity aggregation.
4. Implement score normalization.
5. Implement intent classification.
6. Update the company intent score.
7. Implement score recalculation.
8. Add duplicate-event safeguards.
9. Expose score breakdown through the company API.

### Initial scoring rules

| Activity | Points |
|---|---:|
| Homepage visit | 5 |
| Product page visit | 10 |
| Pricing page visit | 20 |
| Brochure download | 15 |
| Contact form submission | 30 |
| Repeated visit | 10 |

### Intent classification

| Score | Classification |
|---|---|
| 0–39 | Low |
| 40–69 | Medium |
| 70–100 | High |

### Frontend tasks

- Display intent score.
- Display intent classification.
- Display activity history.
- Display score breakdown.
- Add intent filters to company listing.

### Testing

- Verify each activity weight.
- Verify normalization boundaries.
- Verify classification boundaries.
- Verify repeated events.
- Verify recalculation consistency.
- Verify that the final score remains between 0 and 100.

### Deliverables

- Intent scoring service.
- Company-level intent scores.
- Intent classification.
- Score visualization.

### Completion criteria

A company's score is consistently calculated from accepted activity records and correctly displayed in the frontend.

---

## M7 — Campaign Management

**Objective:** Allow marketing managers to create campaigns and identify matching companies.

### Backend tasks

- Create campaign.
- Retrieve campaigns.
- Update campaigns.
- Manage campaign status.
- Implement dynamic target filters.
- Retrieve matching companies.
- Associate companies with campaigns.
- Prevent duplicate campaign-company associations.
- Calculate campaign performance metrics.

### Targeting criteria

- Industry.
- Location.
- Company size.
- Minimum intent score.

### Frontend tasks

- Campaign listing page.
- Create campaign form.
- Edit campaign form.
- Target audience configuration.
- Matching company listing.
- Campaign details page.
- Campaign performance display.

### Testing

- Campaign creation.
- Invalid filter validation.
- Dynamic company filtering.
- Duplicate association prevention.
- Campaign performance calculations.
- Role-based access.

### Deliverables

- Campaign management module.
- Dynamic account targeting.
- Campaign-company associations.
- Campaign performance data.

### Completion criteria

Marketing managers can create campaigns, define target audiences, and view the matching companies using actual database records.

---

## M8 — Analytics Dashboard

**Objective:** Provide a centralized view of business performance.

### Backend tasks

Create `analyticsService.js` using MongoDB aggregation pipelines.

Implement calculations for:

- Total companies.
- Total contacts.
- Total leads.
- High-intent companies.
- Active campaigns.
- Converted leads.
- Conversion rate.
- Revenue pipeline.

### Frontend tasks

- Dashboard layout.
- Summary metric cards.
- Leads by status chart.
- Companies by industry chart.
- Monthly lead generation chart.
- Campaign performance chart.
- High-intent company list.
- Sales representative performance.

### Important requirements

- Use actual database records.
- Avoid hardcoded dashboard numbers.
- Respect user permissions.
- Optimize aggregation queries.
- Handle empty datasets.
- Support appropriate loading and error states.

### Deliverables

- Analytics API.
- Interactive dashboard.
- Database-driven charts.
- Role-aware analytics.

### Completion criteria

Dashboard metrics and visualizations reflect actual stored data and respect the requesting user's access permissions.

---

## M9 — Tasks and Notifications

**Objective:** Implement follow-up management and real-time user notifications.

### 9.1 Task Management

Backend:
- Create task.
- Retrieve tasks.
- Update task.
- Assign task.
- Update task status.
- Filter by assignee, due date, and status.

Frontend:
- Task listing.
- Task creation form.
- Task assignment.
- Due-date display.
- Status management.

### 9.2 Notification Management

Backend:
- Create notification.
- Persist notification.
- Retrieve user notifications.
- Mark notification as read.
- Implement authenticated Socket.IO connections.
- Emit notifications to authorized users.

Frontend:
- Notification list.
- Notification indicator.
- Real-time notification updates.
- Read/unread state.

### Notification triggers

- High-intent company identified.
- Lead assigned.
- Follow-up approaching its due date.
- Lead status changed.
- Campaign target reached.

### Testing

- Task assignment.
- Task status updates.
- Notification persistence.
- Socket authentication.
- User-specific notification delivery.
- Notification retrieval after reconnecting.

### Deliverables

- Task management.
- Persistent notifications.
- Real-time notification delivery.

### Completion criteria

Users can manage assigned tasks and receive only the notifications they are authorized to access.

---

## M10 — Testing and Quality Assurance

**Objective:** Verify the reliability, security, and correctness of the complete application.

### Backend testing

- Unit testing for services.
- API integration testing.
- Model validation testing.
- Authentication testing.
- Authorization testing.
- Error-handling testing.
- Intent scoring testing.
- Analytics calculation testing.

### Frontend testing

- Component testing.
- Form validation.
- Routing and protected pages.
- API integration.
- Loading and error states.
- Responsive layout.
- Role-based navigation.

### End-to-end testing

Test the complete business workflow:

1. Admin creates users.
2. User logs in.
3. Admin or authorized user creates a company.
4. Contacts and leads are associated with the company.
5. Visitor activity is submitted from the demonstration ERP website.
6. Activity is stored.
7. Intent score is calculated.
8. High-intent company is identified.
9. Authorized user receives a notification.
10. Marketing manager creates a campaign.
11. Matching companies are associated with the campaign.
12. Dashboard reflects the latest data.
13. Sales representative manages assigned leads and tasks.

### Security testing

- Unauthorized API requests.
- Invalid JWT.
- Role escalation attempts.
- Record ownership violations.
- Invalid input.
- Sensitive data exposure.
- Environment secret exposure.

### Completion criteria

All critical business workflows pass testing, authorization rules are enforced, and no unresolved critical defects remain.

---

## M11 — Deployment and Documentation

**Objective:** Prepare the application for a stable deployment.

### Deployment tasks

- Configure production environment variables.
- Deploy React frontend.
- Deploy Express backend.
- Configure MongoDB Atlas.
- Configure production CORS.
- Configure frontend API base URL.
- Configure Socket.IO connectivity.
- Verify database connectivity.
- Verify authentication in production.
- Test all major workflows.
- Configure appropriate logging and error monitoring.

### Documentation tasks

- Complete README.
- Add installation instructions.
- Document environment variables.
- Document API endpoints.
- Document database collections.
- Add architecture reference.
- Add implementation plan.
- Add screenshots where useful.

### Deliverables

- Deployed application.
- Production configuration.
- Installation documentation.
- API documentation.
- Final project walkthrough.

### Completion criteria

The deployed application supports the complete core workflow, and another developer can understand and run the project using the documentation.

---

## M12 — Optional AI Integration

**Objective:** Introduce AI features without affecting the reliability of core CRM functionality.

This milestone begins only after the core application is complete and tested.

### Suggested order

1. AI Account Summary.
2. AI Sales Assistant.
3. Natural Language Search.
4. AI Campaign Generator.
5. Advanced Intent Scoring.

### Implementation rules

- Keep AI calls in a dedicated service layer.
- Keep API keys on the backend.
- Validate generated output.
- Enforce authorization before retrieving business data.
- Handle external provider failures.
- Keep the application functional when AI is unavailable.

### Completion criteria

AI features work independently of the core CRM workflows and do not bypass security or business rules.

---

# 4. Module Dependency Map

Implementation must respect the following dependencies.

| Module | Depends on |
|---|---|
| Database models | Project setup |
| Authentication | Database and User model |
| Company management | Authentication and Company model |
| Contact management | Authentication and Company model |
| Lead management | Company and Contact models |
| Activity tracking | Company model and activity API |
| Intent scoring | Activity tracking and Company model |
| Campaign management | Company model and authentication |
| Analytics | Core CRM, scoring, and campaign data |
| Tasks | Authentication and relevant CRM models |
| Notifications | Authentication and notification service |
| AI features | Core APIs, authorization, and business data |

### Critical dependency sequence

Database → Authentication → CRM → Activity Tracking → Intent Scoring → Campaigns → Analytics → Notifications → AI.

Some frontend work, such as wireframes and reusable components, can proceed in parallel with backend foundation work. Integration should happen only after the relevant API contracts are stable.

---

# 5. Definition of Done

A module is not considered complete merely because its code has been written.

Every module must satisfy the following conditions:

- [ ] Database schema implemented.
- [ ] Backend API implemented.
- [ ] Business logic separated into services.
- [ ] Input validation implemented.
- [ ] Authentication and authorization applied.
- [ ] Frontend integrated.
- [ ] Loading and error states handled.
- [ ] Relevant unit tests completed.
- [ ] API integration tests completed.
- [ ] Manual workflow verified.
- [ ] Code reviewed.
- [ ] Changes committed and documented.

---

# 6. Git and Version Control Strategy

Use Git throughout development rather than committing the entire project at the end.

### Branch structure

- `main` — stable and verified code.
- `develop` — integration branch, if using a multi-branch workflow.
- `feature/authentication`
- `feature/company-management`
- `feature/lead-management`
- `feature/activity-tracking`
- `feature/intent-scoring`
- `feature/campaign-management`
- `feature/analytics`
- `feature/notifications`

For a small team or individual project, feature branches can be merged directly into `main` through pull requests if a separate `develop` branch would add unnecessary overhead.

### Commit convention

Use descriptive commit messages:

- `chore: initialize MERN project`
- `feat: implement JWT authentication`
- `feat: add company management APIs`
- `feat: implement activity tracking`
- `feat: add intent scoring service`
- `test: add lead management integration tests`
- `fix: prevent duplicate activity events`
- `docs: update API documentation`

### Pull request requirements

Every meaningful pull request should include:

- Purpose of the change.
- Modules affected.
- Implementation summary.
- Testing performed.
- Screenshots for UI changes.
- Known limitations.

---

# 7. Risk Management

| Risk | Impact | Mitigation |
|---|---|---|
| Unclear scoring formula | Incorrect intent scores | Finalize formula before scoring implementation |
| Poor database relationships | Inconsistent data | Define schemas and references before CRUD modules |
| Weak authorization | Unauthorized data access | Enforce resource-level backend permissions |
| Duplicate activity events | Inflated scores | Use idempotency keys and unique constraints |
| Slow analytics queries | Poor dashboard performance | Use aggregation and appropriate indexes |
| Socket disconnections | Missed live updates | Persist notifications in MongoDB |
| External AI failures | Broken AI features | Isolate AI services and provide fallbacks |
| Scope expansion | Delayed completion | Keep optional features outside the core milestones |

---

# 8. Final Release Acceptance Criteria

MarketPulse is ready for its initial release when:

1. Users can log in with their assigned roles.
2. Backend authorization protects restricted resources.
3. Companies, contacts, and leads can be managed.
4. Website activity is recorded correctly.
5. Intent scores are calculated consistently.
6. Campaigns can target matching companies.
7. Analytics reflect actual database records.
8. Users can create and manage tasks.
9. Notifications are persisted and delivered to authorized users.
10. Core workflows pass end-to-end testing.
11. The application is deployed and documented.

Optional AI features are not required for the initial core release.

---

# 9. Recommended Execution Order

The recommended implementation order is:

**Stage 1 — Foundation**
- Requirements
- Project setup
- Database
- Backend infrastructure

**Stage 2 — Security**
- Authentication
- Authorization
- Protected routes

**Stage 3 — CRM**
- Companies
- Contacts
- Leads

**Stage 4 — Intelligence**
- Activity tracking
- Intent scoring

**Stage 5 — Marketing**
- Campaigns
- Target audience filtering

**Stage 6 — Insights and Productivity**
- Analytics
- Tasks
- Notifications

**Stage 7 — Release**
- Testing
- Security review
- Deployment
- Documentation

**Stage 8 — Enhancements**
- AI integrations
- Advanced reporting
- Additional automation

---

## Final Engineering Recommendation

Treat MarketPulse as a sequence of independently testable modules, not as one large application to be completed all at once.

The first objective should be a stable foundation with authentication and working CRM CRUD operations. Once that foundation is reliable, activity tracking and intent scoring become the central differentiating features of the application.

Do not begin optional AI development until the core data flows, business logic, and authorization model are working correctly.

---

# 10. Module-Level Requirements, Business Rules, and Constraints

This section applies to every milestone. Each module has explicit functional requirements, business rules, implementation constraints, verification cases, and acceptance criteria.

**Terms**
- **REQ:** A capability or quality the module must provide.
- **BR:** A business condition governing application behavior or data.
- **CON:** A technical, security, architectural, or scope boundary.
- **DR:** A decision that must be finalized in M0. Developers and AI tools must not silently invent a permanent business decision.

Unspecified values and policies must be recorded as decision-required items. Do not treat assumptions as approved requirements.

## 10.1 M0 — Requirement Finalization

### Requirements
- REQ-01: Create a functional requirements catalogue for every module.
- REQ-02: Create a role-permission matrix for every protected action and resource.
- REQ-03: Specify entity fields, types, required status, validation, references, uniqueness, indexes, and deletion behavior.
- REQ-04: Specify API contracts: method, path, authentication, authorization, request, response, and error cases.
- REQ-05: Document core user journeys and UI wireframes.
- REQ-06: Define measurable acceptance criteria and test cases for each module.
- REQ-07: Maintain a decision log for unresolved product and technical choices.

### Business rules
- BR-01: The approved architecture and original project requirements define the project scope.
- BR-02: Ambiguous or conflicting requirements must be resolved before dependent implementation.
- BR-03: Optional AI features are not core-release blockers.
- BR-04: Every requirement must map to a module and a verification method.

### Constraints
- CON-01: Do not add features only because an AI tool suggests them.
- CON-02: Do not change the MERN stack or modular-monolith architecture without approval.
- CON-03: Do not invent scoring formulas, role privileges, lifecycle transitions, retention policies, or campaign metric definitions.
- CON-04: Keep scope feasible and prioritize the complete core workflow.
- CON-05: Record unresolved choices rather than hiding assumptions in code.

### Decisions required
- DR-01: Exact fields and uniqueness rules for all entities.
- DR-02: Role-level and record-level permissions.
- DR-03: Company and lead statuses and allowed transitions.
- DR-04: Company identification method on the demonstration ERP website.
- DR-05: Activity deduplication window and idempotency behavior.
- DR-06: Intent formula, normalization, time window, decay/reset, and recalculation policy.
- DR-07: Campaign statuses and metric formulas.
- DR-08: Task assignment, due-date, and completion rules.
- DR-09: Notification triggers and recipient mapping.
- DR-10: Data deletion, archival, and retention policy.
- DR-11: JWT transport, expiry, refresh, and logout strategy.
- DR-12: Deployment environments and allowed origins.

### Acceptance criteria
- Every requirement has a unique ID and verification method.
- Each core workflow has happy-path and failure/edge cases.
- The role matrix and data model are reviewed before dependent work begins.
- No unresolved decision blocks the next milestone.

## 10.2 M1 — Project Initialization and Environment

### Requirements
- REQ-01: Keep frontend and backend applications clearly separated.
- REQ-02: Document install, development, build, and test commands.
- REQ-03: Provide environment-variable examples without real credentials.
- REQ-04: Configure consistent project structure and code-quality scripts.
- REQ-05: Provide a backend health-check endpoint and frontend-backend connectivity check.
- REQ-06: Document supported runtime versions and setup instructions.

### Business rules
- BR-01: A developer must be able to clone, configure, install, and run the project using the README.
- BR-02: Development, test, and production configuration must be distinguishable.
- BR-03: Only reviewed, stable work is merged into the stable branch.

### Constraints
- CON-01: Use React with Vite, Node.js, Express, MongoDB, and Mongoose.
- CON-02: Never commit environment files, credentials, private keys, database dumps, or generated secrets.
- CON-03: Frontend-exposed environment variables are public; backend secrets stay on the server.
- CON-04: Avoid unnecessary dependencies, duplicate libraries, and premature infrastructure.
- CON-05: Keep frontend and backend responsibilities separate.
- CON-06: Follow the agreed branch and commit conventions.

### Acceptance criteria
- A clean clone can be run using documented steps.
- Frontend and backend start successfully.
- Health check responds as documented.
- Missing required environment variables produce clear errors.
- No credentials are committed.

## 10.3 M2 — Database and Backend Foundation

### Requirements
- REQ-01: Create a reusable MongoDB connection module with startup and failure handling.
- REQ-02: Implement approved Mongoose models and schema validation.
- REQ-03: Separate routes, controllers, services, models, middleware, validators, and configuration.
- REQ-04: Implement centralized errors and a consistent API response format.
- REQ-05: Validate and sanitize untrusted request data at API boundaries.
- REQ-06: Add indexes justified by query patterns or uniqueness requirements.
- REQ-07: Log operational errors without exposing credentials or sensitive data.

### Business rules
- BR-01: Persisted data must satisfy approved schema and validation rules.
- BR-02: Services own business logic; controllers handle HTTP concerns and delegate.
- BR-03: Database failures must never be reported as successful operations.
- BR-04: Client errors must not expose stack traces or internal implementation details.

### Constraints
- CON-01: MongoDB is the primary database; do not add another database without approval.
- CON-02: Use Mongoose consistently with the approved data model.
- CON-03: Do not put business logic or database queries in route declarations.
- CON-04: Never trust client-supplied roles, ownership, scores, or server-controlled fields.
- CON-05: Never return password hashes or private authentication fields.
- CON-06: Paginate potentially large collections and cap page sizes.
- CON-07: Avoid unjustified indexes and abstractions.

### Acceptance criteria
- Connection success and failure paths are tested.
- Invalid documents and payloads are rejected.
- API errors follow the agreed format.
- Sensitive fields are excluded from responses.
- Backend structure follows the approved architecture.

## 10.4 M3 — Authentication and Authorization

### Requirements
- REQ-01: Implement the approved user provisioning/registration and login flows.
- REQ-02: Hash passwords with bcrypt; never store or log plaintext passwords.
- REQ-03: Issue and verify signed JWTs using server-side secrets and the approved lifecycle.
- REQ-04: Implement authentication middleware and current-user endpoint.
- REQ-05: Enforce role-based and record-level authorization on the backend.
- REQ-06: Protect frontend routes and show role-appropriate navigation.
- REQ-07: Handle missing, invalid, and expired credentials consistently.
- REQ-08: Implement logout according to the selected token strategy.

### Business rules
- BR-01: Only authenticated users may access protected resources.
- BR-02: Backend authorization is authoritative; hiding a frontend button is not security.
- BR-03: Record access follows the approved role, ownership, and team rules.
- BR-04: Users cannot grant themselves roles or privileges through profile updates.
- BR-05: User creation and role assignment follow the approved provisioning policy.
- BR-06: Password policy, account status, and duplicate-email behavior follow M0 decisions.

### Constraints
- CON-01: Keep JWT secrets and password operations on the backend.
- CON-02: Never store plaintext passwords or expose password hashes.
- CON-03: Never trust role, user ID, owner ID, or permission values from request bodies.
- CON-04: Protect detail, update, delete, export, and aggregate endpoints, not only list endpoints.
- CON-05: JWT storage, cookies, refresh, revocation, and expiry must follow the M0 decision.
- CON-06: Do not add insecure authentication fallbacks.

### Acceptance criteria
- Valid and invalid login cases pass.
- Missing, malformed, expired, and tampered tokens are rejected.
- Each role is tested against allowed and forbidden actions.
- Cross-user and cross-team access attempts are rejected.
- Requests cannot elevate privileges.
- Logout follows the documented token lifecycle.

## 10.5 M4 — Core CRM

### Shared CRM requirements
- REQ-01: Provide create, read, update, and approved delete/archive operations for companies, contacts, and leads.
- REQ-02: Provide search, filtering, sorting, pagination, and detail views where applicable.
- REQ-03: Validate references and required fields on the server.
- REQ-04: Provide loading, empty, success, and error UI states.
- REQ-05: Record ownership and audit metadata where defined in the data model.

### 10.5.1 Company Management

**Requirements**
- REQ-COM-01: Authorized users can create, list, search, filter, view, and update companies.
- REQ-COM-02: Company details show associated contacts, leads, and activity history.
- REQ-COM-03: Company lists support approved pagination and sorting.
- REQ-COM-04: Display intent score/classification when the scoring module is available.
- REQ-COM-05: Detect duplicates using the identity policy approved in M0.

**Business rules**
- BR-COM-01: Required company identity fields are defined in M0.
- BR-COM-02: Company matching must not assume name alone is unique unless approved.
- BR-COM-03: Archive/delete must not silently orphan associated records.
- BR-COM-04: Company visibility follows role and record-level permissions.
- BR-COM-05: Intent score is system-managed, not editable through ordinary company updates.

**Constraints**
- CON-COM-01: Enforce validation and authorization on the backend.
- CON-COM-02: Do not hardcode company counts or intent scores in the UI.
- CON-COM-03: Reject client attempts to modify system-managed fields.
- CON-COM-04: Paginate company list endpoints.

**Acceptance criteria**
- CRUD, search, filtering, sorting, and pagination pass.
- Duplicate handling follows the documented identity policy.
- Unauthorized access is rejected.
- Archive/delete preserves referential integrity.

### 10.5.2 Contact Management

**Requirements**
- REQ-CON-01: Authorized users can create, list, view, update, and perform approved delete/archive operations on contacts.
- REQ-CON-02: Contacts can be associated with valid companies according to the relationship model.
- REQ-CON-03: Contact lists can be filtered by company and approved fields.
- REQ-CON-04: Contact detail shows its company and relevant linked CRM records.
- REQ-CON-05: Validate email and other fields using M0 field definitions.

**Business rules**
- BR-CON-01: Required company references must point to an existing, accessible company.
- BR-CON-02: Contact visibility follows the company and record-access policy.
- BR-CON-03: Duplicate contact handling follows M0; do not assume email is globally unique unless approved.
- BR-CON-04: Removing a contact must not silently delete linked leads or historical activity.

**Constraints**
- CON-CON-01: Check existence and access for every supplied company reference.
- CON-CON-02: Do not expose private contact data to unauthorized roles.
- CON-CON-03: Keep contact validation in reusable validators.

**Acceptance criteria**
- Contact CRUD and company association pass.
- Invalid/inaccessible company references are rejected.
- Duplicate behavior follows the documented policy.
- Removal does not corrupt related records.

### 10.5.3 Lead Management

**Requirements**
- REQ-LEAD-01: Authorized users can create, list, view, update, assign, and manage leads.
- REQ-LEAD-02: Leads can reference valid companies and contacts where applicable.
- REQ-LEAD-03: Leads can be assigned to eligible sales representatives.
- REQ-LEAD-04: Lead lists support filters for status, assignee, company, and approved fields.
- REQ-LEAD-05: Lead detail shows relevant company/contact information and activity.
- REQ-LEAD-06: Backend validates all lead status changes.

**Business rules**
- BR-LEAD-01: Allowed statuses and transitions must be defined in M0.
- BR-LEAD-02: Only authorized roles can assign or reassign leads.
- BR-LEAD-03: Assignees must be active eligible users under the role/team policy.
- BR-LEAD-04: Company/contact references must be valid and consistent where required.
- BR-LEAD-05: Conversion, closure, reopening, and duplicate-lead behavior follow M0 decisions.
- BR-LEAD-06: Frontend controls do not grant permission to change status or assignment.

**Constraints**
- CON-LEAD-01: Enforce lifecycle and assignment rules in backend services.
- CON-LEAD-02: Do not trust client-supplied owner, creator, or audit fields.
- CON-LEAD-03: Prevent access-control bypass by changing URL or API identifiers.
- CON-LEAD-04: Keep lifecycle logic out of React components and route handlers.

**Acceptance criteria**
- Lead CRUD, assignment, filtering, and transitions pass.
- Invalid transitions and ineligible assignees are rejected.
- Cross-user access attempts are rejected.
- Company/contact consistency is tested.

## 10.6 M5 — Website Activity Tracking

### Requirements
- REQ-01: Accept only documented event types from the demonstration ERP website.
- REQ-02: Validate event type, timestamp, visitor/session ID, source, and company association fields defined in M0.
- REQ-03: Persist accepted events with server-controlled receipt metadata.
- REQ-04: Support idempotency and duplicate protection.
- REQ-05: Provide authorized activity history retrieval and filtering.
- REQ-06: Document the ERP website integration contract.
- REQ-07: Tracking failures must not interrupt normal ERP website interactions.

### Business rules
- BR-01: Only accepted event types contribute to activity history and intent scoring.
- BR-02: Company association uses the approved identity-resolution method; never infer a real company from arbitrary visitor input.
- BR-03: Duplicate submissions follow the idempotency policy and must not inflate scores.
- BR-04: Distinguish event time from server receipt time if both are stored.
- BR-05: Invalid or unsupported events follow the documented rejection behavior.
- BR-06: Visitor identifiers follow the project's privacy requirements.

### Constraints
- CON-01: Validate company association for unauthenticated browser submissions.
- CON-02: Never expose privileged CRM credentials or internal APIs in the ERP frontend.
- CON-03: Apply payload-size, validation, and rate protections to public tracking endpoints.
- CON-04: Do not collect unnecessary personal or sensitive data.
- CON-05: Tracking failure must not block page navigation, downloads, or form interaction.
- CON-06: Keep event ingestion separate from score calculation.

### Acceptance criteria
- All supported event types are accepted with valid payloads.
- Unsupported types and malformed payloads are rejected.
- Duplicate submissions do not create duplicate scoring effects.
- Company association follows the approved flow.
- Tracking failure does not break the ERP website.
- Activity history is permission-protected.

## 10.7 M6 — Buying Intent Scoring Engine

### Requirements
- REQ-01: Implement scoring in a dedicated backend service.
- REQ-02: Calculate scores from persisted accepted activity records.
- REQ-03: Expose a score breakdown by activity type.
- REQ-04: Normalize and classify scores using approved ranges.
- REQ-05: Support deterministic recalculation from source events.
- REQ-06: Recalculate on qualifying activity and through an approved backfill mechanism.
- REQ-07: Record calculation version/time when needed to explain score changes.

### Business rules
- BR-01: Proposed weights are homepage 5, product 10, pricing 20, brochure 15, contact form 30, repeat visit 10; confirm in M0.
- BR-02: Proposed bands are Low 0–39, Medium 40–69, High 70–100; confirm in M0.
- BR-03: Formula, normalization, time window, decay, reset, repeat-visit definition, and maximum contribution must be documented before implementation.
- BR-04: Only valid, non-duplicate events affect the score.
- BR-05: Same events and same scoring configuration must produce the same result.
- BR-06: Score and classification are system-generated and cannot be directly edited.
- BR-07: Scoring configuration changes must have a documented historical recalculation policy.

### Constraints
- CON-01: Keep scoring logic in a service, not controllers or frontend code.
- CON-02: Keep the score within the approved range (proposed 0–100).
- CON-03: Do not silently change weights or thresholds.
- CON-04: Prevent duplicate events from contributing more than once under the idempotency policy.
- CON-05: Do not recalculate every company's entire history on every dashboard request.
- CON-06: Do not replace the explainable baseline model with opaque AI scoring.

### Acceptance criteria
- Unit tests cover weights and classification boundaries.
- Normalization, time-window, decay, and repeat-visit tests match the approved formula.
- Duplicate events do not inflate scores.
- Recalculation is deterministic.
- Score breakdown reconciles with the displayed score.

## 10.8 M7 — Campaign Management

### Requirements
- REQ-01: Authorized marketing users can create, view, update, and manage campaigns.
- REQ-02: Campaigns support approved statuses and schedule fields.
- REQ-03: Target criteria include industry, location, company size, and minimum intent score as approved.
- REQ-04: Backend returns matching companies from persisted records and validated filters.
- REQ-05: Users can associate eligible companies with campaigns.
- REQ-06: Prevent duplicate campaign-company associations.
- REQ-07: Display campaign details and defined performance metrics.

### Business rules
- BR-01: Campaign statuses, transitions, dates, and active/inactive behavior are defined in M0.
- BR-02: Filter behavior, including missing company attributes, must be documented.
- BR-03: All selected criteria apply together unless M0 specifies different matching logic.
- BR-04: Campaign/company association uniqueness follows the approved data model.
- BR-05: Metric formulas and sources must be defined; never invent clicks, impressions, conversions, or revenue that are not captured.
- BR-06: Only authorized roles can manage campaigns and target membership.

### Constraints
- CON-01: Perform filtering and authorization on the backend.
- CON-02: Do not load the entire company collection into the browser for filtering.
- CON-03: Do not hardcode matching companies or campaign metrics.
- CON-04: Allowlist filter fields, operators, and value types.
- CON-05: Do not imply that a campaign was sent if the system only stores a campaign definition and target accounts.

### Acceptance criteria
- Campaign CRUD and lifecycle rules pass.
- Filters return expected companies.
- Invalid filters and missing fields behave as documented.
- Duplicate associations are prevented.
- Metrics use only defined, available data.
- Unauthorized operations are rejected.

## 10.9 M8 — Analytics Dashboard

### Requirements
- REQ-01: Provide approved measures: companies, contacts, leads, high-intent companies, active campaigns, converted leads, conversion rate, and revenue pipeline only where supporting data exists.
- REQ-02: Provide planned charts and lists using database-backed results.
- REQ-03: Support approved date ranges and filters if specified in M0.
- REQ-04: Apply role and record-level permissions to every aggregate.
- REQ-05: Handle loading, empty, partial-data, and error states.
- REQ-06: Document each metric's definition and source fields/collections.

### Business rules
- BR-01: Every metric has one documented formula and inclusion/exclusion policy.
- BR-02: Conversion rate defines numerator, denominator, and time period before implementation.
- BR-03: Revenue pipeline is not shown as a meaningful value unless required opportunity/value data exists and is defined.
- BR-04: Counts and charts use the same permission scope as the requesting user.
- BR-05: Empty or unavailable data must not be represented by fabricated values.

### Constraints
- CON-01: Calculate authoritative metrics in backend services/aggregations, not only in the browser.
- CON-02: Do not hardcode dashboard data.
- CON-03: Avoid expensive unbounded aggregations on every render; use justified indexes and optimizations.
- CON-04: Never leak aggregates from records the user cannot access.
- CON-05: Charts need clear labels and empty-state behavior.

### Acceptance criteria
- Metric calculations match documented test datasets.
- Role-specific users see only permitted aggregates.
- Empty, large, and filtered datasets behave correctly.
- Dashboard values reconcile with source records.
- Performance is tested on a representative dataset.

## 10.10 M9 — Tasks and Notifications

### 10.10.1 Task Management

**Requirements**
- REQ-TASK-01: Authorized users can create, view, update, assign, and complete tasks.
- REQ-TASK-02: Tasks can link to supported CRM records.
- REQ-TASK-03: Task lists filter by assignee, due date, and status.
- REQ-TASK-04: Users can identify overdue and upcoming tasks.
- REQ-TASK-05: Assignment and status changes are persisted.

**Business rules**
- BR-TASK-01: Task statuses and allowed transitions are defined in M0.
- BR-TASK-02: Assignees must be active eligible users.
- BR-TASK-03: Visibility and editing follow the role/record permission matrix.
- BR-TASK-04: Due-date timezone and overdue calculation behavior must be documented.
- BR-TASK-05: Linked-record deletion/archive follows the approved task-retention behavior.

**Constraints**
- CON-TASK-01: Validate assignee and linked-record references on the backend.
- CON-TASK-02: Do not rely on browser time alone for authoritative due-date status.
- CON-TASK-03: Prevent unauthorized reassignment or edits by changing request IDs.

**Acceptance criteria**
- Creation, assignment, update, completion, and filtering pass.
- Invalid assignees/references are rejected.
- Overdue behavior follows the documented timezone policy.
- Access restrictions are tested.

### 10.10.2 Notification Management

**Requirements**
- REQ-NOT-01: Persist notifications in MongoDB.
- REQ-NOT-02: Retrieve notifications for the authenticated recipient.
- REQ-NOT-03: Support read/unread state and mark-as-read.
- REQ-NOT-04: Use authenticated Socket.IO connections for live delivery.
- REQ-NOT-05: Retrieve persisted notifications after reconnect.
- REQ-NOT-06: Implement approved triggers and recipient rules.

**Business rules**
- BR-NOT-01: Every notification has a defined recipient and event type.
- BR-NOT-02: Users can read/update only their notifications unless approved admin access applies.
- BR-NOT-03: Notification creation is tied to a qualifying event and protected from duplicate processing.
- BR-NOT-04: Real-time delivery is supplemental; persistence and retrieval are authoritative.
- BR-NOT-05: Trigger and recipient mapping must be finalized in M0.

**Constraints**
- CON-NOT-01: Authenticate Socket.IO connections and authorize room membership server-side.
- CON-NOT-02: Never trust a client-provided user ID to select a recipient or socket room.
- CON-NOT-03: Do not include sensitive record details unless the recipient may access them.
- CON-NOT-04: A successful socket emit does not prove persistence.
- CON-NOT-05: Separate notification generation from transport.

**Acceptance criteria**
- Notifications persist and are retrieved for the correct user.
- Unauthorized reads/updates are rejected.
- Socket authentication and recipient isolation are tested.
- Reconnection retrieves missed notifications.
- Duplicate event processing does not create unintended duplicates.

## 10.11 M10 — Testing and Quality Assurance

### Requirements
- REQ-01: Maintain unit tests for services and validation.
- REQ-02: Maintain API integration tests for critical endpoints.
- REQ-03: Test frontend routes, forms, loading states, and API error handling.
- REQ-04: Test core journeys end to end.
- REQ-05: Test authentication, authorization, validation, and sensitive-data handling.
- REQ-06: Maintain repeatable test fixtures and setup/cleanup.
- REQ-07: Record defects with severity, reproduction steps, and expected/actual behavior.

### Business rules
- BR-01: A working happy path alone does not make a feature complete.
- BR-02: Critical workflows must pass before release.
- BR-03: Security, data-integrity, or core-workflow defects block release unless explicitly accepted by the project owner.
- BR-04: Tests verify observable behavior, not implementation details alone.

### Constraints
- CON-01: Never use production credentials or real customer data in automated tests.
- CON-02: Tests must be deterministic and isolated.
- CON-03: Never report unexecuted tests as passing.
- CON-04: Do not suppress failures merely to obtain a green test run.
- CON-05: Test backend authorization independently of frontend visibility.

### Acceptance criteria
- Unit, integration, and end-to-end suites run using documented commands.
- Core end-to-end workflow passes.
- Security and cross-role test cases pass.
- No unresolved release-blocking defects remain.
- Results and known limitations are recorded.

## 10.12 M11 — Deployment and Documentation

### Requirements
- REQ-01: Deploy frontend, backend, and MongoDB configuration to approved services.
- REQ-02: Configure production environment variables and allowed origins.
- REQ-03: Verify API, database, authentication, and Socket.IO connectivity in production.
- REQ-04: Provide health checks and appropriate operational logs.
- REQ-05: Document setup, environment variables, scripts, architecture, APIs, data model, and deployment.
- REQ-06: Verify production using the critical end-to-end workflow.

### Business rules
- BR-01: Deployment is complete only after production smoke tests pass.
- BR-02: Production configuration is separate from local development.
- BR-03: Deployment failures must be visible, not reported as success.
- BR-04: Documentation describes implemented behavior, not planned features.

### Constraints
- CON-01: Never commit production secrets or expose them in browser bundles/logs.
- CON-02: Restrict production CORS to approved frontend origins.
- CON-03: Use HTTPS for production traffic.
- CON-04: Do not use development-only settings in production.
- CON-05: Do not claim monitoring, backup, recovery, or uptime guarantees unless configured and verified.
- CON-06: Keep deployment choices within the approved budget and environment.

### Acceptance criteria
- Production frontend and backend are reachable.
- Database connectivity and protected login work.
- Core workflow passes against production services.
- Socket.IO works in the deployed environment.
- Setup and deployment documentation is reproducible.
- No secrets are exposed in client assets or repository files.

## 10.13 M12 — Optional AI Integration

### Requirements
- REQ-01: Scope each AI capability with an explicit input/output contract.
- REQ-02: Keep provider calls in a dedicated backend service.
- REQ-03: Validate and constrain model output before use.
- REQ-04: Enforce normal user permissions before retrieving AI context.
- REQ-05: Provide loading, timeout, error, and provider-unavailable states.
- REQ-06: Clearly identify AI-generated content and allow review before consequential use.
- REQ-07: Keep core CRM usable when the AI provider is unavailable.

### Business rules
- BR-01: AI output is advisory unless an explicitly approved workflow permits an automated action.
- BR-02: AI cannot independently change ownership, permissions, campaign status, or authoritative records without an authorized user action.
- BR-03: AI context is limited to records the requesting user may access.
- BR-04: Users must distinguish suggestions from verified database facts.
- BR-05: AI-generated campaign content must be reviewed before use.
- BR-06: AI scoring cannot replace the explainable baseline without separate approval and evaluation.

### Constraints
- CON-01: Keep provider keys and privileged prompts on the backend.
- CON-02: Do not send records to an AI provider unless permitted by the data-handling policy.
- CON-03: Treat model output and retrieved text as untrusted; validate before rendering, storing, or acting.
- CON-04: Never execute generated code, database queries, or actions without validation and authorization.
- CON-05: Apply rate limits, timeouts, and bounded input/output sizes.
- CON-06: AI is optional and does not block the initial core release.
- CON-07: Do not fabricate facts when context is missing; communicate uncertainty.

### Acceptance criteria
- Each AI feature is tested for valid output, malformed output, provider failure, timeout, and insufficient context.
- Authorization is enforced before context retrieval.
- Generated content is clearly identified and reviewable.
- Core workflows work with AI disabled.
- AI cannot bypass permissions or perform unauthorized writes.

---

# 11. Cross-Module Engineering Rules and Global Constraints

These rules apply to every module.

## 11.1 Architecture and code organization
- Follow the approved modular-monolith architecture.
- Separate routes, controllers, services, models, middleware, validators, and configuration.
- Keep business logic in services and reusable validation in validators/middleware.
- Avoid circular dependencies and unnecessary abstraction.
- Prefer readable, maintainable code over clever or compressed code.
- Do not introduce microservices or infrastructure without an approved requirement.

## 11.2 Data integrity
- Validate all data at backend boundaries.
- Validate referenced records and the caller's permission to use them.
- Define uniqueness and deletion behavior explicitly.
- Use atomic or transactional operations where multi-record consistency requires them and the deployment supports them.
- Do not silently orphan related records.
- Treat derived fields such as intent score and analytics metrics as server-controlled.

## 11.3 API behavior
- Use consistent resource naming, HTTP methods, status codes, and response/error formats.
- Validate query parameters, pagination, sorting fields, and filter operators.
- Do not expose stack traces or sensitive implementation details.
- Document authentication and authorization for every protected endpoint.
- Frontend validation never replaces backend validation.

## 11.4 Security and privacy
- Apply least-privilege access.
- Enforce authorization on every backend route and real-time channel.
- Never expose secrets, password hashes, or private tokens.
- Avoid collecting or logging unnecessary personal data.
- Sanitize user-generated content before rendering where injection is possible.
- Protect public endpoints against abusive volume and oversized payloads.

## 11.5 Frontend behavior
- Data-driven screens support loading, empty, success, and error states as applicable.
- Forms provide clear validation feedback.
- Do not hardcode records or authoritative metrics.
- Hidden controls are not a security boundary.
- Keep API communication in reusable client/service modules.
- Maintain usable layouts across the agreed target screen sizes.

## 11.6 Performance and reliability
- Paginate potentially large collections.
- Add indexes based on query patterns.
- Avoid repeated database calls and unbounded aggregation.
- Handle network, database, and provider failures explicitly.
- Persist important events and notifications that must survive reconnects.
- Do not claim performance targets until measurable targets are agreed and tested.

## 11.7 AI-assisted implementation guardrails
- Treat this plan and the approved architecture as project instructions, not permission to invent unspecified behavior.
- Before implementing a module, read its requirements, rules, constraints, dependencies, and acceptance criteria.
- If a decision is unresolved, ask for clarification or record it as decision-required.
- Modify only files necessary for the requested module and explain broader changes.
- Do not add packages, endpoints, fields, or features without a requirement or approval.
- After implementation, report changed files, behavior, tests executed, results, and known limitations.
- Never claim a feature or test is complete unless it has been implemented or executed.

---

# 12. Module Completion Gate

A module is Complete only when all applicable checks pass:

- [ ] Functional requirements implemented.
- [ ] Business rules implemented and tested.
- [ ] Constraints followed; no unauthorized scope or architecture changes.
- [ ] Database fields, references, indexes, and deletion behavior match the approved specification.
- [ ] API contract and error behavior documented.
- [ ] Backend authentication and authorization enforced.
- [ ] Frontend loading, empty, and error states implemented.
- [ ] Unit tests pass.
- [ ] API integration tests pass.
- [ ] Relevant cross-module and end-to-end tests pass.
- [ ] No unresolved critical/high-severity defects remain.
- [ ] Documentation and Git changes reviewed.

If an item is not applicable, record why. If an unresolved decision affects correctness or security, the module cannot be marked complete.

---

# 13. Requirement Traceability

Maintain a traceability record in the project backlog or issue tracker:

| Requirement ID | Module | Implementation reference | Test reference | Status |
|---|---|---|---|---|
| Example: REQ-LEAD-01 | Lead Management | API/service/component link | Test case link | Not started |

Every requirement must map to implementation and verification. Update its status as work progresses; code presence alone is not proof of completion.

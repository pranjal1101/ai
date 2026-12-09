# MarketPulse — Implementation Plan

**Project:** MarketPulse  
**Architecture:** Modular Monolith with Layered Backend  
**Technology:** MERN Stack  
**Document Type:** Software Implementation Plan  
**Status:** M0 complete; implementation milestones M1–M12 pending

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

**Status:** Complete. The detailed decisions and acceptance requirements are maintained in [M0_REQUIREMENTS.md](M0_REQUIREMENTS.md), [ROLE_PERMISSION_MATRIX.md](ROLE_PERMISSION_MATRIX.md), and [UI_WIREFRAMES.md](UI_WIREFRAMES.md). Progress for every task in every milestone is maintained in [IMPLEMENTATION_TRACKER.md](IMPLEMENTATION_TRACKER.md).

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

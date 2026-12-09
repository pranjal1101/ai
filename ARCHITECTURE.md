# MarketPulse — System Architecture

**Architecture style:** Modular Monolith with a Layered Backend  
**Technology stack:** MERN (MongoDB, Express.js, React, Node.js)  
**Document status:** Approved architecture proposal

---

## 1. Architectural Approach

MarketPulse will use a **Modular Monolithic Architecture with a layered backend**.

This approach is appropriate because the application contains several interconnected business modules, but does not require the operational complexity of microservices.

### Architectural objectives

- Keep business modules logically separated.
- Make the application maintainable, testable, and straightforward to debug.
- Avoid unnecessary infrastructure and distributed-system complexity.
- Allow new modules and optional AI capabilities to be added incrementally.
- Establish clear boundaries between presentation, application logic, and persistence.

### Primary application layers

1. **Presentation layer:** React pages, reusable components, routing, client-side state, and API communication.
2. **Application layer:** Express routes, middleware, controllers, and business services.
3. **Data layer:** MongoDB collections and Mongoose models.

The React frontend communicates with the Express backend through REST APIs. Socket.IO supports authenticated real-time notifications. The backend accesses MongoDB through Mongoose.

---

## 2. High-Level System Architecture

```mermaid
flowchart TD
    U[Users: Admin, Sales, Marketing]
    V[Demonstration ERP Website]
    FE[React Frontend]
    API[Express REST API]
    MW[Authentication and RBAC Middleware]
    CTRL[Controllers]
    SVC[Business Services]
    DB[(MongoDB)]
    SOCKET[Socket.IO Server]
    AI[Optional AI Services]

    U --> FE
    V --> API
    FE --> API
    FE <--> SOCKET
    API --> MW
    MW --> CTRL
    CTRL --> SVC
    SVC <--> DB
    SVC --> SOCKET
    SVC -. Optional integration .-> AI
```

### Request lifecycle

1. A user interacts with the React application.
2. React sends an HTTP request to the Express API.
3. Authentication middleware validates the user's JWT.
4. Authorization middleware checks role permissions and resource access.
5. The controller validates and coordinates the request.
6. The service executes the business logic.
7. Mongoose communicates with MongoDB.
8. The API returns a consistent response.
9. Relevant real-time events are emitted through Socket.IO.

The demonstration ERP website can submit activity events to the backend through a dedicated activity-tracking endpoint.

---

## 3. Backend Architecture

The backend follows a layered architecture. Each layer has a defined responsibility.

| Layer | Responsibility |
|---|---|
| Routes | Define API endpoints and connect middleware/controllers |
| Middleware | Authentication, authorization, validation, and error handling |
| Controllers | Handle HTTP requests and responses |
| Services | Implement business rules and coordinate operations |
| Models | Define MongoDB schemas and persistence behavior |
| Utils | Shared helper functions and reusable utilities |
| Config | Database, Socket.IO, and application configuration |

**Architectural rule:** Business logic must not be implemented directly in route definitions or controllers. Controllers should delegate operations to services.

### Proposed backend structure

```text
backend/
│
├── config/
│   ├── db.js
│   └── socket.js
│
├── models/
│   ├── User.js
│   ├── Company.js
│   ├── Contact.js
│   ├── Lead.js
│   ├── Activity.js
│   ├── Campaign.js
│   ├── CampaignAccount.js
│   ├── Task.js
│   └── Notification.js
│
├── routes/
│   ├── authRoutes.js
│   ├── userRoutes.js
│   ├── companyRoutes.js
│   ├── contactRoutes.js
│   ├── leadRoutes.js
│   ├── activityRoutes.js
│   ├── campaignRoutes.js
│   ├── taskRoutes.js
│   ├── notificationRoutes.js
│   └── analyticsRoutes.js
│
├── controllers/
│   ├── authController.js
│   ├── companyController.js
│   ├── contactController.js
│   ├── leadController.js
│   ├── activityController.js
│   ├── campaignController.js
│   ├── taskController.js
│   ├── notificationController.js
│   └── analyticsController.js
│
├── services/
│   ├── authService.js
│   ├── companyService.js
│   ├── leadService.js
│   ├── activityService.js
│   ├── intentScoringService.js
│   ├── campaignService.js
│   ├── analyticsService.js
│   ├── taskService.js
│   └── notificationService.js
│
├── middleware/
│   ├── authMiddleware.js
│   ├── roleMiddleware.js
│   ├── validateMiddleware.js
│   └── errorMiddleware.js
│
├── utils/
│   ├── generateToken.js
│   ├── ApiError.js
│   └── asyncHandler.js
│
├── app.js
├── server.js
└── .env.example
```

### Backend responsibilities

- **Routes** define the public API surface and attach the required middleware.
- **Middleware** enforces cross-cutting concerns before controller execution.
- **Controllers** translate HTTP requests into service calls and format responses.
- **Services** own business rules, calculations, and multi-model workflows.
- **Models** define data structure, validation, indexes, and relationships.
- **Config** initializes infrastructure dependencies.

---

## 4. Frontend Architecture

The frontend uses a component-based React architecture.

### Proposed frontend structure

```text
frontend/
│
├── public/
│
├── src/
│   ├── assets/
│   │
│   ├── components/
│   │   ├── common/
│   │   ├── layout/
│   │   ├── forms/
│   │   ├── tables/
│   │   └── charts/
│   │
│   ├── pages/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── companies/
│   │   ├── contacts/
│   │   ├── leads/
│   │   ├── campaigns/
│   │   ├── tasks/
│   │   ├── notifications/
│   │   ├── users/
│   │   └── profile/
│   │
│   ├── services/
│   │   ├── api.js
│   │   ├── authService.js
│   │   ├── companyService.js
│   │   ├── leadService.js
│   │   └── analyticsService.js
│   │
│   ├── context/
│   │   └── AuthContext.jsx
│   │
│   ├── hooks/
│   │
│   ├── routes/
│   │   ├── AppRoutes.jsx
│   │   └── ProtectedRoute.jsx
│   │
│   ├── utils/
│   │
│   ├── App.jsx
│   └── main.jsx
│
└── package.json
```

### Frontend design principles

- Use reusable components instead of duplicating UI.
- Centralize API configuration using Axios.
- Manage authentication state through React Context.
- Protect routes based on authentication and user roles.
- Keep pages, reusable components, and API services separate.
- Use server-side pagination, filtering, and sorting for large datasets.
- Provide loading, empty, success, and error states.
- Design responsive layouts for supported screen sizes.

---

## 5. Database Architecture

MongoDB is the primary persistence layer. Mongoose provides schema definitions, validation, and data access.

### Primary collections

| Collection | Purpose |
|---|---|
| Users | Authentication, roles, and user profiles |
| Companies | Target business accounts |
| Contacts | Individuals associated with companies |
| Leads | Sales opportunities |
| Activities | Website visitor and account activity events |
| Campaigns | Marketing campaign information |
| CampaignAccounts | Campaign-to-company relationships |
| Tasks | Follow-up and assigned work |
| Notifications | Persistent user notifications |

### Entity relationships

```mermaid
erDiagram
    USERS ||--o{ LEADS : assigned_to
    USERS ||--o{ TASKS : assigned_to
    USERS ||--o{ CAMPAIGNS : creates
    USERS ||--o{ NOTIFICATIONS : receives

    COMPANIES ||--o{ CONTACTS : has
    COMPANIES ||--o{ LEADS : generates
    COMPANIES ||--o{ ACTIVITIES : records
    COMPANIES ||--o{ CAMPAIGN_ACCOUNTS : targeted_by
    COMPANIES ||--o{ TASKS : associated_with

    CONTACTS ||--o{ LEADS : associated_with
    LEADS ||--o{ TASKS : followed_up_by

    CAMPAIGNS ||--o{ CAMPAIGN_ACCOUNTS : includes
```

### Relationship definitions

- One company can have multiple contacts.
- One company can generate multiple leads.
- One contact can be associated with multiple leads.
- One sales representative can manage multiple leads.
- One company can generate multiple activities.
- One campaign can target multiple companies.
- One company can participate in multiple campaigns.
- Users can have multiple tasks and notifications.

**Design decision:** `CampaignAccounts` is a separate collection because the relationship between campaigns and companies is many-to-many. It also provides a natural place to store campaign-specific account status and outcome data when required.

### Proposed schema fields

#### Users

- `name`
- `email` — unique
- `password` — securely hashed
- `role`
- `isActive`

#### Companies

- `name`
- `website`
- `industry`
- `location`
- `employeeCount`
- `annualRevenue`
- `companySize`
- `status`
- `intentScore`
- `intentClassification`

#### Contacts

- `firstName`
- `lastName`
- `email`
- `phone`
- `designation`
- `companyId` — reference to Company

#### Leads

- `title`
- `companyId`
- `contactId`
- `assignedTo`
- `status`
- `estimatedValue`
- `notes`

#### Activities

- `companyId`
- `visitorId`
- `eventType`
- `page`
- `sessionId`
- `eventMetadata`
- `timestamp`
- `idempotencyKey`

#### Campaigns

- `name`
- `description`
- `targetIndustry`
- `targetLocation`
- `minimumIntentScore`
- `startDate`
- `endDate`
- `status`
- `createdBy`

#### Tasks

- `title`
- `description`
- `assignedTo`
- `companyId`
- `leadId`
- `dueDate`
- `status`

#### Notifications

- `userId`
- `message`
- `type`
- `isRead`
- `createdAt`

All schemas should use Mongoose validation and timestamps where appropriate. References should use consistent MongoDB ObjectId types and explicit population or aggregation where needed.

### Indexing strategy

Indexes should support frequently used lookup, filtering, sorting, and uniqueness requirements.

| Collection | Suggested indexes |
|---|---|
| Users | Unique email; role |
| Companies | Name; industry; location; intentScore; status |
| Contacts | companyId; email |
| Leads | companyId; assignedTo; status |
| Activities | companyId + timestamp; unique idempotencyKey where applicable |
| Campaigns | status; createdBy |
| CampaignAccounts | campaignId + companyId (unique compound index) |
| Tasks | assignedTo; dueDate; status |
| Notifications | userId; isRead; createdAt |

Indexes should be validated against actual query patterns. Avoid adding indexes indiscriminately because indexes also increase storage and write costs.

---

## 6. Authentication and Role-Based Authorization

MarketPulse supports four application roles.

| Role | Access scope |
|---|---|
| Admin | Entire application and user administration |
| Sales Manager | Sales teams, permitted accounts, and sales analytics |
| Sales Representative | Assigned companies, leads, and tasks |
| Marketing Manager | Campaigns, target accounts, and marketing analytics |

### Authentication workflow

```mermaid
flowchart TD
    A[User Login] --> B[Validate Credentials]
    B --> C{Credentials Valid?}
    C -->|No| D[Return Error]
    C -->|Yes| E[Generate JWT]
    E --> F[Client Receives Authentication]
    F --> G[Protected API Request]
    G --> H[Verify JWT]
    H --> I{Valid Token?}
    I -->|No| J[401 Unauthorized]
    I -->|Yes| K[Check User Role]
    K --> L{Permission Granted?}
    L -->|No| M[403 Forbidden]
    L -->|Yes| N[Execute Request]
```

### Security implementation

- Hash passwords using bcrypt.
- Use JWT-based authentication.
- Verify authentication through backend middleware.
- Enforce role-based authorization through dedicated middleware.
- Protect frontend routes as a user-experience measure.
- Enforce resource-level authorization on every protected backend operation.
- Validate and sanitize incoming data.
- Store secrets in environment variables.
- Configure CORS for trusted application origins.
- Use secure authentication cookies with HttpOnly, Secure, and appropriate SameSite settings when cookie-based JWT transport is selected.

**Important:** Hiding a frontend page is not authorization. Every protected backend operation must independently enforce permissions. Sales representatives must not be able to access another representative's records by changing an ID in an API request.

---

## 7. Core Business Logic Architecture

The following modules contain the primary business workflows of MarketPulse.

### 7.1 Website Activity Tracking

The demonstration ERP website communicates with the MarketPulse backend to submit visitor activity events.

```mermaid
sequenceDiagram
    participant V as Visitor
    participant W as ERP Website
    participant API as Express API
    participant AS as Activity Service
    participant DB as MongoDB

    V->>W: Opens a page
    W->>API: Send activity event
    API->>AS: Validate event
    AS->>DB: Store activity
    DB-->>AS: Activity saved
    AS-->>API: Success
    API-->>W: Event accepted
```

Supported activity types:

- Homepage visit.
- Product page visit.
- Pricing page visit.
- Brochure download.
- Contact form submission.
- Repeated website visit.

For the educational implementation, company identification will use simulated company identities or a demonstration form. The system must not imply that it can reliably identify every anonymous website visitor without an appropriate identity or enrichment source.

### 7.2 Buying Intent Scoring Engine

The intent scoring engine is implemented as a separate backend service: `intentScoringService.js`.

#### Initial scoring rules

| Activity | Points |
|---|---:|
| Homepage visit | +5 |
| Product page visit | +10 |
| Pricing page visit | +20 |
| Brochure download | +15 |
| Contact form submission | +30 |
| Repeated website visit | +10 |

#### Scoring workflow

```mermaid
flowchart TD
    A[New Activity Received] --> B[Validate Event]
    B --> C{Already Processed?}
    C -->|Yes| D[Ignore Duplicate]
    C -->|No| E[Save Activity]
    E --> F[Calculate Activity Score]
    F --> G[Aggregate Company Activity Scores]
    G --> H[Normalize Score to 100]
    H --> I[Classify Intent]
    I --> J[Update Company Record]
    J --> K{High Intent?}
    K -->|Yes| L[Generate Notification]
    K -->|No| M[Finish]
    L --> M
```

#### Score classification

| Score | Classification |
|---|---|
| 0–39 | Low Intent |
| 40–69 | Medium Intent |
| 70–100 | High Intent |

The final score must remain between 0 and 100.

#### Scoring design rules

1. Scoring executes on the backend.
2. Duplicate events must not increase the score twice.
3. Activity records remain the source of truth.
4. Company scores are updated after accepted events.
5. Score breakdowns should be available in company details.
6. The score calculation and classification thresholds should be centralized and testable.

The scoring service should use a consistent recalculation strategy rather than relying on uncontrolled repeated increments. The exact normalization and time-window policy should be finalized against the business requirements before implementation.

### 7.3 Campaign Management

Campaign management uses dynamic company filtering.

Example target audience:

```text
Industry = Jewellery
Location = India
Intent Score >= 60
Company Size = Medium or Large
```

#### Workflow

1. Marketing manager creates a campaign.
2. The manager defines the target audience criteria.
3. The backend queries matching companies.
4. Matching companies are associated with the campaign through CampaignAccounts.
5. Campaign performance is calculated from associated companies, contacts, enquiries, and leads, according to the defined metrics.
6. Campaign analytics are displayed to authorized users.

Email delivery and advertising platform integrations are outside the mandatory scope.

### 7.4 Analytics Architecture

The dashboard must use actual MongoDB records rather than hardcoded demonstration metrics.

The `analyticsService.js` module uses MongoDB aggregation pipelines to calculate:

- Total companies.
- Total contacts.
- Total leads.
- High-intent accounts.
- Active campaigns.
- Converted leads.
- Conversion rate.
- Revenue pipeline.

#### Dashboard visualizations

- Leads by status.
- Companies by industry.
- Monthly lead generation.
- Campaign performance.
- High-intent companies.
- Sales representative performance.

Analytics endpoints must enforce the same role and data-access restrictions as other modules. Aggregation queries should respect the requesting user's permitted data scope.

### 7.5 Tasks and Notifications

Tasks and notifications are separate modules.

Socket.IO delivers authenticated real-time notifications, while MongoDB persists notification records so users can retrieve them after reconnecting.

```mermaid
sequenceDiagram
    participant S as Business Service
    participant NS as Notification Service
    participant DB as MongoDB
    participant IO as Socket.IO
    participant U as React Client

    S->>NS: Trigger notification event
    NS->>DB: Save notification
    DB-->>NS: Saved
    NS->>IO: Emit user notification
    IO-->>U: Real-time update
    U->>U: Update notification UI
```

#### Notification triggers

- High-intent company identified.
- Lead assigned.
- Follow-up approaching its due date.
- Lead status changed.
- Campaign target reached.

Socket.IO connections must be authenticated. Users should receive only notifications they are authorized to access. Persisting the notification before emitting it prevents a transient socket delivery from becoming the only record of an event.

---

## 8. REST API Architecture

All backend endpoints follow a consistent REST API structure.

**Base path:** `/api`

### API modules

| Module | Method | Endpoint |
|---|---|---|
| Authentication | POST | `/auth/register` |
| Authentication | POST | `/auth/login` |
| Authentication | GET | `/auth/me` |
| Users | GET | `/users` |
| Users | PUT | `/users/:id` |
| Companies | GET | `/companies` |
| Companies | POST | `/companies` |
| Companies | GET | `/companies/:id` |
| Companies | PUT | `/companies/:id` |
| Companies | DELETE | `/companies/:id` |
| Contacts | GET | `/contacts` |
| Contacts | POST | `/contacts` |
| Leads | GET | `/leads` |
| Leads | POST | `/leads` |
| Leads | PUT | `/leads/:id` |
| Activities | POST | `/activities` |
| Activities | GET | `/activities` |
| Campaigns | GET | `/campaigns` |
| Campaigns | POST | `/campaigns` |
| Tasks | GET | `/tasks` |
| Tasks | POST | `/tasks` |
| Notifications | GET | `/notifications` |
| Analytics | GET | `/analytics/dashboard` |

Additional endpoints can be introduced for individual module operations, such as updating statuses, assigning records, marking notifications as read, and managing campaign targets.

### API response convention

Successful response:

```json
{
  "success": true,
  "message": "Company created successfully",
  "data": {
    "id": "company_id",
    "name": "ABC Jewellery"
  }
}
```

Error response:

```json
{
  "success": false,
  "message": "Company not found",
  "error": {
    "code": "NOT_FOUND"
  }
}
```

### HTTP status codes

| Code | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Resource not found |
| 409 | Conflict |
| 500 | Internal server error |

All list endpoints should follow consistent pagination and filtering conventions.

Example:

```http
GET /api/companies?page=1&limit=10&industry=Jewellery&sort=intentScore
```

The API should validate pagination limits, allowed sort fields, and filter values rather than passing arbitrary client input directly into database queries.

---

## 9. Error Handling and Validation

The application implements centralized error handling.

### Request lifecycle

```text
Incoming Request
      |
      v
Authentication Middleware
      |
      v
Authorization Middleware
      |
      v
Request Validation
      |
      v
Controller
      |
      v
Service
      |
      v
Database Operation
      |
      v
Response / Central Error Handler
```

### Responsibilities

- Validate request bodies and query parameters.
- Validate MongoDB ObjectIds.
- Handle missing records.
- Handle duplicate records and unique-index conflicts.
- Handle database connection failures.
- Return meaningful and consistent error messages.
- Avoid exposing stack traces or sensitive information in production.
- Keep error response structures consistent across modules.

Validation should happen at the API boundary, while Mongoose schema validation provides an additional persistence-level safeguard.

---

## 10. Non-Functional Architecture Requirements

| Area | Implementation |
|---|---|
| Performance | Server-side pagination and optimized queries |
| Security | JWT, bcrypt, RBAC, and resource-level access checks |
| Reliability | Centralized error handling and validation |
| Maintainability | Layered architecture and reusable components |
| Scalability | Modular services and indexed collections |
| Usability | Responsive UI and consistent feedback |
| Data integrity | Schema validation and duplicate prevention |
| Real-time updates | Authenticated Socket.IO connections |

### Performance considerations

- Index frequently queried MongoDB fields.
- Use aggregation pipelines for analytics.
- Fetch only the database fields required by a response.
- Use pagination for large datasets.
- Debounce frontend search inputs.
- Avoid unnecessary API requests and database writes.
- Use appropriate React state management.
- Review query execution plans for expensive operations as data volume grows.

---

## 11. Optional AI Architecture

AI capabilities are extensions, not prerequisites for the core application. They should be isolated from the main business logic.

```mermaid
flowchart TD
    UI[React Frontend]
    API[Express API]
    AUTH[Authentication and Authorization]
    AI[AI Service Layer]
    DATA[Company and Activity Data]
    LLM[External LLM API]

    UI --> API
    API --> AUTH
    AUTH --> AI
    AI --> DATA
    AI --> LLM
    LLM --> AI
    AI --> API
    API --> UI
```

### Potential AI extensions

| Feature | Responsibility |
|---|---|
| AI Account Summary | Summarize company activity |
| AI Sales Assistant | Recommend companies to contact |
| Natural Language Search | Convert natural language into validated filters |
| Advanced Intent Scoring | Incorporate additional buying signals |
| AI Campaign Generator | Generate campaign descriptions and content |

### AI integration principles

- Keep provider-specific API calls inside the AI service layer.
- Keep API keys on the backend.
- Validate all AI-generated output before using it.
- Treat AI recommendations as suggestions, not authoritative business decisions.
- Do not allow AI to bypass authorization or execute unrestricted database queries.
- Provide graceful error handling when an external AI provider is unavailable.
- Keep the core CRM workflows functional without AI services.

---

## 12. Development and Implementation Sequence

The following sequence minimizes integration dependencies and allows each major capability to be tested before the next is introduced.

### Phase 1 — Requirement Analysis and Planning

- Finalize system architecture.
- Define database schemas.
- Create the ER diagram.
- Design UI wireframes.

### Phase 2 — Project Setup

- Initialize React and Express.
- Configure MongoDB.
- Establish the Git workflow.
- Configure environment variables.

### Phase 3 — Authentication and Authorization

- Registration and login.
- JWT authentication.
- Password hashing.
- Role-based permissions.

### Phase 4 — Core CRM Modules

- Company management.
- Contact management.
- Lead management.
- CRUD operations and API integration.

### Phase 5 — Activity Tracking and Intent Scoring

- Demonstration ERP website.
- Activity tracking.
- Activity storage.
- Intent scoring service.

### Phase 6 — Marketing and Analytics

- Campaign management.
- Target audience filtering.
- Dashboard APIs.
- MongoDB aggregation.

### Phase 7 — Tasks and Notifications

- Task management.
- Notification persistence.
- Socket.IO integration.

### Phase 8 — Testing and Deployment

- API testing using Postman.
- Frontend testing.
- Authorization testing.
- Bug fixing.
- Deployment and documentation.

### Phase 9 — Optional AI Extensions

- AI account summaries.
- AI sales assistant.
- Natural language search.
- AI campaign generation.

Each phase should include appropriate unit or integration tests for the functionality introduced.

---

## 13. Key Architectural Decisions

| Decision | Reason |
|---|---|
| Modular monolith | Avoid unnecessary microservice complexity |
| Layered backend | Separate business logic from HTTP handling |
| MongoDB references | Represent relationships without excessive duplication |
| Separate scoring service | Centralize and test intent calculations |
| Separate campaign-account collection | Support many-to-many relationships |
| JWT authentication | Secure API access |
| RBAC middleware | Enforce role-based permissions |
| Socket.IO | Deliver real-time notifications |
| MongoDB aggregation | Calculate dashboard metrics from actual data |
| Isolated AI services | Keep AI optional and independently maintainable |

These decisions provide a consistent foundation while leaving room for future enhancements.

---

## 14. Project Scope and Boundaries

### Core implementation

- Authentication and user management.
- Company and account management.
- Contact and lead management.
- Website activity tracking.
- Intent scoring.
- Campaign management.
- Analytics dashboard.
- Tasks and notifications.

### Optional implementation

- AI account summaries.
- AI sales assistant.
- Natural language search.
- Advanced intent scoring.
- AI campaign generator.

### Explicitly outside the required scope

- Commercial-grade anonymous visitor identification.
- IP-based company enrichment.
- Mandatory email delivery integration.
- Advertising platform integrations.

These boundaries keep the first implementation focused on the core CRM and account-intelligence workflows.

---

## Architecture Review Notes

The following items were open during architecture review and have been resolved as M0 planning decisions. Their implementation remains pending in the relevant milestones:

1. **Intent score normalization:** Rolling 30-day window, capped weighted sum from 0 to 100, no decay in v1, and explicit repeat-visit safeguards. See M0_REQUIREMENTS.md.
2. **Company identification:** Explicit demo-company selector with a server-issued opaque tracking token; no IP/fingerprint-based identification. See M0_REQUIREMENTS.md.
3. **Record ownership:** Admin, team-scoped Sales Manager, assigned-record Sales Representative, and campaign-scoped Marketing Manager rules. See ROLE_PERMISSION_MATRIX.md.
4. **Campaign metrics:** Target/associated companies, attributed leads, converted leads, conversion rate and open pipeline have defined sources and formulas. See M0_REQUIREMENTS.md.
5. **Notification delivery:** Persist notifications in MongoDB before Socket.IO emission; reconnecting clients retrieve persisted records. See M0_REQUIREMENTS.md.

These are planning decisions, not implemented features. Implementation and verification are tracked in IMPLEMENTATION_TRACKER.md.


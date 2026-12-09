# MarketPulse — M0 Functional Requirements and Business Rules

**Milestone:** M0 — Requirement Finalization and Technical Planning  
**Status:** Complete for the agreed educational/demo scope  
**Source of truth:** This document, together with ROLE_PERMISSION_MATRIX.md and UI_WIREFRAMES.md  
**Related:** ARCHITECTURE.md, IMPLEMENTATION_PLAN.md, IMPLEMENTATION_TRACKER.md

## 1. Purpose and scope

This document converts the approved modular-monolith MERN architecture into implementable, testable requirements. M0 defines what the system must do and the rules it must enforce; it does not mean application code has been implemented.

MarketPulse is a CRM and account-intelligence application. Its core workflow is to manage companies, contacts and leads; record activity from a demonstration ERP website; calculate company-level buying intent; support campaign targeting; and present operational analytics, tasks and notifications.

Commercial-grade anonymous visitor identification, IP-based enrichment, email delivery, advertising integrations and optional AI features are outside the mandatory core scope.

## 2. Actors and system-wide rules

Roles:
- Admin
- Sales Manager
- Sales Representative
- Marketing Manager

System-wide requirements:
1. All business records must be persisted in MongoDB; dashboard values must not be hardcoded.
2. Backend services are the authority for business rules and authorization. Frontend route guards are user-experience controls only.
3. Every protected API request must authenticate the user and enforce role plus record-level access.
4. Validate request bodies, query parameters, identifiers and state transitions at the API boundary; retain Mongoose validation as a second layer.
5. Use consistent success/error response envelopes, pagination and HTTP status codes.
6. Store timestamps in UTC and render them in the user's local timezone.
7. Use soft archive for companies, contacts, leads and campaigns where history or references must be retained. Hard deletion is reserved for safe cleanup of records that have no dependent history and is an Admin-only operation.
8. Activity records are append-only business evidence. Do not edit or delete an activity through ordinary CRM screens.
9. All important state changes should record actor and timestamp where applicable.
10. Optional AI functionality must not be required for core workflows.

## 3. Module requirements

### 3.1 Authentication and user management
- A user can register only when registration is enabled or an Admin provisions the account. Public self-registration is disabled by default for the demo.
- A user can log in using a unique email and password.
- Passwords are stored as bcrypt hashes; plaintext passwords are never stored or returned.
- The client receives authentication through a Secure, HttpOnly, SameSite=Lax cookie over HTTPS in production.
- Use a 15-minute access JWT and a 7-day rotating refresh session. Refresh credentials are stored hashed server-side and are revoked on logout, password reset, account deactivation or refresh-token reuse detection.
- Provide current-user, refresh and logout operations.
- Inactive users cannot authenticate. Every protected request checks token validity and current account status.
- Admin can create, update, activate/deactivate users and assign roles. A user cannot grant themselves a role.

### 3.2 Company management
- Authorized users can create, list, view and update company records.
- Company list supports search by name/website, filters, sorting and pagination.
- Company details show company profile, associated contacts, leads, activities, campaigns and tasks according to the viewer's permissions.
- Company fields: name, website, industry, location, employeeCount, annualRevenue, companySize, status, intentScore, intentClassification, owner/assignedTeam where applicable, createdBy, updatedBy, timestamps and archivedAt.
- Company name is required. Website must be normalized when supplied. Numeric fields must be non-negative.
- Company status values are Prospect, Customer and Inactive. Status changes must be auditable. Archived records are excluded from ordinary lists unless explicitly requested by an authorized user.
- Duplicate company handling must use normalized website as the strongest match when available; otherwise warn on a likely duplicate name + location. Do not silently merge records.

### 3.3 Contact management
- Authorized users can create, list, view, update and archive contacts.
- A contact must belong to exactly one active company for the core workflow.
- Fields: firstName, lastName, email, phone, designation, companyId, owner/assignedTo where applicable, createdBy, updatedBy, timestamps and archivedAt.
- Validate email format when supplied; email is not globally unique because the same person may use different addresses across contexts, but duplicate email within the same company should produce a warning or conflict according to the API contract.
- Contact visibility follows the associated company's access scope unless a stricter record-level assignment applies.

### 3.4 Lead management
- Authorized users can create, list, view and update leads, assign leads, and change lead status.
- A lead must reference an existing company; contactId is optional but, when supplied, must belong to the same company.
- Fields: title, companyId, contactId, assignedTo, status, estimatedValue, notes, source, createdBy, updatedBy, timestamps and archivedAt.
- Lead statuses and allowed transitions:
  - New → Contacted, Qualified or Lost
  - Contacted → Qualified or Lost
  - Qualified → Proposal or Lost
  - Proposal → Converted or Lost
  - Lost → New (reopen, with reason)
  - Converted is terminal for ordinary users; Admin correction requires an audit reason.
- A status update must include a valid transition. Reopening a Lost lead requires a reason.
- Sales Representatives can update leads assigned to them; Sales Managers can manage leads within their permitted team scope; Admin has full access.
- estimatedValue must be zero or greater. Converted leads remain available for analytics and audit history.

### 3.5 Website activity tracking
- The demonstration ERP website submits only the supported event types: homepage_visit, product_page_visit, pricing_page_visit, brochure_download, contact_form_submission and repeated_visit.
- Each accepted event includes eventType, company identity token/selected demo company, visitorId, sessionId, page where relevant, eventMetadata, timestamp and idempotencyKey.
- Backend validates the event type, company reference and payload size, then persists the event.
- Duplicate idempotency keys are rejected or acknowledged as already processed; they must never add intent points twice.
- Activity records are immutable through normal application operations.
- The demo website must continue functioning if the tracking API is temporarily unavailable; tracking failure is non-blocking.
- Event timestamps are server-validated and normalized to UTC. Do not trust arbitrary future timestamps.

### 3.6 Buying intent scoring
- Scoring is calculated on the backend from accepted Activity records.
- Scoring window: rolling 30 days, evaluated at recalculation time. Events older than 30 days do not contribute.
- Initial weights: homepage visit +5; product page visit +10; pricing page visit +20; brochure download +15; contact form submission +30; repeated visit +10.
- Repeated-visit bonus is awarded only when the same visitor has a second or later distinct session for the same company within the rolling 30-day window. Award at most one repeated_visit bonus per visitor/session pair and cap repeat bonuses at three per visitor in the window.
- Raw score = sum of eligible event weights in the rolling 30-day window.
- Final score = min(100, max(0, raw score)). No time decay is applied in the first release. This is a transparent capped weighted score, not a statistical probability.
- Classification: 0–39 Low, 40–69 Medium, 70–100 High.
- Recalculation from source activity records is deterministic and idempotent. Activity records remain the source of truth; do not rely on uncontrolled increments.
- Store score, classification, calculatedAt and an explainable score breakdown on the company or provide the breakdown through the company API.
- Score must always be an integer from 0 to 100.

### 3.7 Campaign management
- Marketing Managers can create, view, update, activate, pause and complete campaigns. Admin has full access. Other roles receive only the read access defined in ROLE_PERMISSION_MATRIX.md.
- Campaign fields: name, description, targetIndustry, targetLocation, minimumIntentScore, targetCompanySize, startDate, endDate, status, createdBy, timestamps and archivedAt.
- Campaign status values: Draft, Active, Paused, Completed, Archived. Only Draft can be activated before its start date; Active can be Paused or Completed; Paused can be reactivated or Completed; Completed is terminal except Admin correction with audit reason.
- Target criteria are dynamic filters over company data: industry, location, company size and minimum intent score.
- Matching companies are associated through CampaignAccounts. Enforce a unique compound index on campaignId + companyId.
- Campaign targeting does not imply that an email or advertisement was delivered. Email/advertising execution is out of scope.
- Campaign performance definitions:
  - Target companies: count of companies matching the campaign filters at calculation time.
  - Associated companies: count of unique CampaignAccounts for the campaign.
  - Campaign leads: count of leads attributed to the campaign and created during the campaign attribution period.
  - Converted leads: campaign leads whose status is Converted.
  - Conversion rate: converted leads / campaign leads × 100; return 0 when campaign leads = 0.
  - Open pipeline: sum of estimatedValue for campaign-attributed leads not in Converted or Lost status.
  - Attributed contacts: distinct contacts associated with campaign companies that were created or explicitly associated during the campaign period; label clearly as associated contacts, not reached contacts.
- Do not report impressions, clicks, email opens, delivered messages or revenue generated unless a future integration provides those source events.

### 3.8 Analytics dashboard
- Analytics API aggregates real persisted records.
- Core metrics: total active companies, total active contacts, total non-archived leads, high-intent companies, active campaigns, converted leads, lead conversion rate and open revenue pipeline.
- Lead conversion rate = converted leads / all non-archived leads × 100; return 0 when denominator is zero. The dashboard must label the denominator.
- Open revenue pipeline = sum of estimatedValue for leads not in Converted or Lost status.
- Charts: leads by status, companies by industry, monthly lead creation, campaign performance, high-intent companies and sales representative performance.
- All queries must apply the requesting user's data scope. Empty datasets return zero/empty series, not errors.
- Avoid exposing another team's or user's restricted records through aggregation results.

### 3.9 Task management
- Authorized users can create, view, update and assign tasks within their record scope.
- Fields: title, description, assignedTo, createdBy, companyId, leadId, dueDate, status, priority, completedAt and timestamps.
- Task statuses: Open, In Progress, Completed, Cancelled. Completed and Cancelled tasks are excluded from the default active-task view.
- A task may reference a company, a lead, or both; when both are supplied, the lead must belong to that company.
- Sales Representatives can manage tasks assigned to them; Managers can manage tasks in their team scope; Admin has full access.

### 3.10 Notifications
- Persist notifications in MongoDB before attempting Socket.IO delivery.
- Notification fields: userId, type, message, relatedEntityType, relatedEntityId, isRead, createdAt and readAt.
- Triggers: high-intent company identified, lead assigned, follow-up approaching due date, lead status changed and campaign target threshold reached.
- Socket.IO connections are authenticated. A user may join only their own notification room.
- Users can list and mark their own notifications as read. Admin does not automatically read private user notifications unless an explicit administrative requirement is introduced.
- Reconnecting clients retrieve persisted notifications; socket delivery is not the source of truth.

### 3.11 API, validation and error handling
- Base path: /api. Use REST conventions and JSON.
- Standard success envelope: success, message, data. Standard error envelope: success=false, message, error.code and optional field details.
- Use 200 for successful reads/updates, 201 for creation, 400 for invalid input, 401 for unauthenticated, 403 for forbidden, 404 for missing records, 409 for conflicts and 500 for unexpected server errors.
- List endpoints use page, limit, sort and validated filters. Enforce a safe maximum page size.
- Validate ObjectIds, enums, dates, numeric ranges and cross-record relationships.
- Controllers handle HTTP concerns; services own business rules; models enforce persistence constraints.
- Never return password hashes, refresh-token hashes, secret values or stack traces to clients.

## 4. Database schema and relationship decisions

Collections:
- User
- AuthSession (refresh-session hashes, expiry, revokedAt, userId, createdAt, user-agent metadata where appropriate)
- Company
- Contact
- Lead
- Activity
- Campaign
- CampaignAccount
- Task
- Notification

Key relationships:
- Company 1—many Contacts, Leads, Activities and Tasks.
- Contact 1—many Leads.
- User 1—many assigned Leads, Tasks and Notifications.
- Campaign many—many Companies through CampaignAccount.
- Lead optionally references one Contact and must reference one Company.
- AuthSession belongs to one User.

Use ObjectId references, Mongoose timestamps and schema-level validation. Unique indexes: User.email; AuthSession tokenHash; Activity.idempotencyKey (scoped appropriately); CampaignAccount campaignId + companyId. Supporting indexes are documented in ARCHITECTURE.md and should be verified against query patterns during M2/M10.

## 5. Company identification for the demonstration ERP

Use an explicit demo-company selection flow. The visitor selects one of the seeded demonstration companies in a clearly labelled demo selector or submits a demo enquiry form that includes the selected company. The demo ERP obtains a server-issued opaque tracking token for that demo company and includes it with subsequent activity events. The MarketPulse API validates the token and maps it to an existing demo company.

Do not infer a real company from an anonymous IP address, fingerprint a visitor, or claim that the mechanism identifies real-world organizations. A visitorId and sessionId are pseudonymous demo identifiers, not verified personal identities. If no valid demo-company token is present, store no company-level intent event (or accept it into an explicitly unassociated event bucket only if that is implemented later).

## 6. Authentication transport and lifecycle decision

Use JWTs in Secure, HttpOnly, SameSite=Lax cookies in production; use localhost-compatible secure configuration for local development. Access token lifetime is 15 minutes. Refresh session lifetime is 7 days with rotation on use. Store only a hash of refresh credentials in AuthSession. Logout revokes the current session and clears cookies. Revoke all sessions on password reset, account deactivation or detected refresh-token reuse. Never place JWTs in localStorage.

## 7. API endpoint specification (M0 baseline)

| Area | Method and path | Purpose |
|---|---|---|
| Auth | POST /api/auth/register | Admin-controlled account creation or enabled registration |
| Auth | POST /api/auth/login | Authenticate and set cookies |
| Auth | POST /api/auth/refresh | Rotate refresh session and issue access token |
| Auth | POST /api/auth/logout | Revoke current session and clear cookies |
| Auth | GET /api/auth/me | Return current safe user profile |
| Users | GET /api/users | Admin user listing |
| Users | POST /api/users | Admin creates user |
| Users | GET /api/users/:id | Admin reads user |
| Users | PATCH /api/users/:id | Admin updates user/role/status |
| Companies | GET /api/companies | Scoped list with filters |
| Companies | POST /api/companies | Create company |
| Companies | GET /api/companies/:id | Scoped company details |
| Companies | PATCH /api/companies/:id | Update company |
| Companies | DELETE /api/companies/:id | Archive company; hard-delete only under retention rules |
| Contacts | GET /api/contacts | Scoped list |
| Contacts | POST /api/contacts | Create contact |
| Contacts | GET /api/contacts/:id | Read contact |
| Contacts | PATCH /api/contacts/:id | Update contact |
| Contacts | DELETE /api/contacts/:id | Archive contact |
| Leads | GET /api/leads | Scoped list with status/assignee filters |
| Leads | POST /api/leads | Create lead |
| Leads | GET /api/leads/:id | Read lead |
| Leads | PATCH /api/leads/:id | Update lead |
| Leads | PATCH /api/leads/:id/status | Validate and apply status transition |
| Leads | PATCH /api/leads/:id/assignee | Assign lead |
| Activities | POST /api/activities | Accept validated tracking event |
| Activities | GET /api/activities | Scoped activity history |
| Campaigns | GET /api/campaigns | Scoped campaign list |
| Campaigns | POST /api/campaigns | Create campaign |
| Campaigns | GET /api/campaigns/:id | Campaign details and metrics |
| Campaigns | PATCH /api/campaigns/:id | Update campaign |
| Campaigns | PATCH /api/campaigns/:id/status | Apply campaign status transition |
| Campaigns | GET /api/campaigns/:id/matches | Return companies matching targeting rules |
| Campaigns | POST /api/campaigns/:id/companies | Associate matching companies |
| Tasks | GET /api/tasks | Scoped task list |
| Tasks | POST /api/tasks | Create task |
| Tasks | GET /api/tasks/:id | Read task |
| Tasks | PATCH /api/tasks/:id | Update/assign task |
| Notifications | GET /api/notifications | Current user's notifications |
| Notifications | PATCH /api/notifications/:id/read | Mark own notification read |
| Analytics | GET /api/analytics/dashboard | Scoped dashboard metrics |
| Demo tracking | POST /api/demo/company-token | Issue demo tracking token for selected seeded company |

This is the baseline contract. Additional endpoints require a documented use case and must preserve the same validation and authorization rules.

## 8. M0 acceptance checklist

- [x] Approved architecture reviewed.
- [x] Module-level functional requirements documented.
- [x] Role and record-level permissions documented.
- [x] Database fields and relationships finalized for the first release.
- [x] Lead and company statuses plus transitions defined.
- [x] Activity event types and validation rules defined.
- [x] Intent weights, 30-day window, normalization and classification defined.
- [x] Campaign metrics and formulas defined.
- [x] Demonstration company identification flow selected.
- [x] Initial low-fidelity UI wireframes documented.
- [x] API baseline and authentication lifecycle decisions documented.

**M0 exit rule:** M1 may begin against these documented contracts. If implementation discovers a necessary change, update the relevant requirement and tracker before or alongside the code change; do not silently invent behavior.

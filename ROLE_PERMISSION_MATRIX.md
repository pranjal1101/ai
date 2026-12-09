# MarketPulse — Role and Record-Level Permission Matrix

**Milestone:** M0  
**Status:** Finalized baseline for the first release  
**Related:** M0_REQUIREMENTS.md

## 1. Permission principles

1. Authorization is enforced by backend middleware and service-level record filters.
2. Frontend navigation is not a security boundary.
3. Admin has system-wide access. Other roles are restricted by business function and record scope.
4. A Sales Representative can access only assigned leads, assigned tasks, and companies/contacts connected to those assigned records or explicitly assigned to the representative.
5. A Sales Manager can access records owned by members of their configured team. A manager cannot access another manager's team unless explicitly granted.
6. Marketing Managers can manage campaigns and view company/contact data needed for targeting. They do not receive unrestricted access to sales notes or private sales tasks.
7. Deny by default. Any operation not explicitly allowed below is forbidden.
8. Record ownership/team scope must be applied in the database query, not checked only after fetching an unrestricted record.

## 2. Role capability matrix

Legend: **Full** = create/read/update/archive in allowed scope; **Read** = read-only; **Scoped** = operation allowed only for records in role scope; **No** = denied.

| Resource / operation | Admin | Sales Manager | Sales Representative | Marketing Manager |
|---|---|---|---|---|
| Users: list/create/update/activate/role | Full | No | No | No |
| Companies: create/read/update/archive | Full | Scoped | Scoped | Read + campaign-relevant fields |
| Contacts: create/read/update/archive | Full | Scoped | Scoped | Read + campaign-relevant fields |
| Leads: create/read/update/status/assign | Full | Scoped; assign within team | Scoped; assigned leads only | Read summary only; no sales-note access |
| Activities: submit from demo tracker | System/API only | No direct edit | No direct edit | No direct edit |
| Activities: read company activity | Full | Scoped | Scoped | Read for campaign-relevant companies |
| Intent score and breakdown | Full | Scoped | Scoped | Read |
| Campaigns: create/update/status/archive | Full | Read | No | Full |
| Campaign target filters/matches | Full | Read | No | Full |
| Campaign-company associations | Full | Read | No | Full |
| Analytics dashboard | Full | Sales/team scope | Own assigned scope | Marketing/campaign scope |
| Tasks: create/read/update/assign | Full | Team scope | Own assigned tasks | No by default |
| Notifications: read/mark own read | Own + admin diagnostics | Own only | Own only | Own only |
| System configuration | Full | No | No | No |

## 3. Record scope rules

### Admin
- Can access all non-deleted application records and administer users.
- Destructive actions must be audited. Admin access does not bypass schema validation or business-state transition rules without an explicit correction reason.

### Sales Manager
- Has a required teamId/team membership relationship.
- Can access leads assigned to members of that team and companies/contacts linked to those leads or explicitly assigned to the team.
- Can create and assign leads only within the manager's team.
- Can view sales analytics aggregated only over that team.
- Cannot change user roles or access unrelated teams.

### Sales Representative
- Can access leads where assignedTo equals the authenticated user's ID.
- Can access the company and contact records linked to those assigned leads, plus companies explicitly assigned to the representative.
- Can update assigned leads and tasks, subject to valid status transitions.
- Cannot reassign a lead to another representative, alter role/team membership, or query another representative's records by changing an ID or filter parameter.
- Can create a lead only for a company within their permitted scope.

### Marketing Manager
- Can manage campaigns and campaign targeting.
- Can read company fields needed for targeting and segmentation: name, website, industry, location, employeeCount/companySize, intentScore and intentClassification.
- Can read limited contact identity/business fields needed for campaign planning, subject to privacy rules.
- Cannot read private sales notes, unrestricted lead details, sales-representative private tasks or user administration data.
- Marketing analytics are restricted to campaigns and permitted target-company aggregates.

## 4. Backend enforcement requirements

- Authentication middleware validates cookie JWT, expiry, session status and active user status.
- Role middleware checks allowed roles for the operation.
- Service layer builds a scope filter from the authenticated user (Admin unrestricted; Manager teamId; Representative assignedTo/user ownership; Marketing campaign scope).
- Read-by-ID, update-by-ID, delete/archive and aggregate endpoints must all apply scope filters.
- Reject attempts to override scope through ownerId, assignedTo, teamId or userId query/body fields.
- Socket.IO notification rooms are derived from authenticated identity; clients cannot choose another user's room.
- Return 401 for missing/invalid authentication, 403 for authenticated but unauthorized operations, and 404 for records outside the user's visible scope where disclosure would reveal existence.
- Add automated authorization tests for each role and cross-record access attempts.

## 5. Required user/team fields

User fields include role, isActive and teamId (nullable for Admin and Marketing Manager unless a future organization model requires otherwise). Assigned records use assignedTo and, where useful, ownerId. Team membership must be represented consistently; do not infer a manager's team from client-supplied data.

## 6. M0 sign-off

This matrix is the first-release authorization contract. Any additional role, permission, cross-team access or data field exposure must be documented and reviewed before implementation.

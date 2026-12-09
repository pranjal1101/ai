# MarketPulse — Initial Low-Fidelity UI Wireframes

**Milestone:** M0  
**Status:** Initial structure complete; visual styling is intentionally deferred  
**Purpose:** Establish page hierarchy, primary actions and information layout before frontend implementation.

These are structural wireframes, not final visual designs. Use a consistent CRM layout, responsive behavior, accessible labels, clear empty/loading/error states and role-aware navigation.

## 1. Global application shell

```text
+-----------------------------------------------------------------------+
| MarketPulse logo | Global search                 | Notifications | Me |
+------------------+----------------------------------------------------+
| Sidebar          | Page title                         Primary action |
| - Dashboard      | Breadcrumbs                                          |
| - Companies      |----------------------------------------------------|
| - Contacts       | Main page content                                    |
| - Leads          |                                                    |
| - Activities*    |                                                    |
| - Campaigns**    |                                                    |
| - Tasks***       |                                                    |
| - Analytics      |                                                    |
|                  |                                                    |
+------------------+----------------------------------------------------+
* Activity navigation may be read-only / embedded in company details.
** Campaigns visible to Marketing Manager, Admin and permitted readers.
*** Tasks visible according to role permissions.
```

## 2. Login

```text
+--------------------------------------+
|              MarketPulse             |
|                                      |
|              Welcome back            |
|          Email [________________]    |
|       Password [________________]    |
|                                      |
|              [ Sign in ]             |
|       Forgot password? (if enabled)  |
|                                      |
|  Error / validation message area     |
+--------------------------------------+
```

Registration is not a public default route. Admin-provisioned users receive credentials/setup instructions through the approved process.

## 3. Dashboard

```text
+-----------------------------------------------------------------------+
| Dashboard                                             Date range [v]  |
| [Companies] [Contacts] [Leads] [High intent] [Active campaigns]      |
|                                                                       |
| +------------------------------+ +--------------------------------+ |
| | Leads by status              | | Monthly lead generation         | |
| |        chart                 | |             chart               | |
| +------------------------------+ +--------------------------------+ |
|                                                                       |
| +------------------------------+ +--------------------------------+ |
| | Companies by industry        | | Campaign performance            | |
| |        chart                 | |             chart               | |
| +------------------------------+ +--------------------------------+ |
|                                                                       |
| High-intent companies                         Sales performance      |
| Company | Score | Industry | Owner             Rep | Leads | Converted|
+-----------------------------------------------------------------------+
```

Metrics and charts must be backed by scoped API results. Empty datasets display a useful empty state.

## 4. Company list and company details

```text
Company list
+-----------------------------------------------------------------------+
| Companies                                      [ + Add company ]      |
| Search [____________] Industry [v] Status [v] Intent [v] Owner [v]   |
| Company | Industry | Location | Size | Intent | Status | Actions     |
| ...                                                                   |
|                         < Prev   Page 1 of N   Next >                  |
+-----------------------------------------------------------------------+

Company details
+-----------------------------------------------------------------------+
| Company name                         [Edit] [Archive]                 |
| Industry | Website | Location | Size | Status | Intent score         |
| Tabs: Overview | Contacts | Leads | Activity | Campaigns | Tasks      |
| Overview: company profile, owner, created/updated timestamps          |
| Intent: score, classification, calculated date, score breakdown       |
| Related records: scoped lists with links to detail pages              |
+-----------------------------------------------------------------------+
```

## 5. Contact list and contact details

```text
+-----------------------------------------------------------------------+
| Contacts                                            [ + Add contact ] |
| Search [____________] Company [v] Owner [v]                           |
| Name | Designation | Company | Email | Phone | Actions                |
| ...                                                                   |
+-----------------------------------------------------------------------+
```

Contact create/edit form fields: first name, last name, email, phone, designation and required company association. Display validation beside the relevant field.

## 6. Lead list and lead details

```text
+-----------------------------------------------------------------------+
| Leads                                                 [ + Add lead ]  |
| Search [________] Status [v] Assignee [v] Company [v]                 |
| Title | Company | Contact | Assignee | Status | Value | Actions       |
+-----------------------------------------------------------------------+

Lead details
+-----------------------------------------------------------------------+
| Lead title                                      [Edit] [Change status]|
| Company | Contact | Assignee | Estimated value | Current status       |
| Status history / audit timeline                                      |
| Notes                                                                 |
| Related tasks                                                         |
+-----------------------------------------------------------------------+
```

Status changes must show only valid next states and require a reason when reopening Lost or applying an Admin correction.

## 7. Campaign list and campaign details

```text
+-----------------------------------------------------------------------+
| Campaigns                                          [ + Create campaign]|
| Search [________] Status [v] Date range [v]                           |
| Name | Status | Start/end | Target companies | Conversion | Actions  |
+-----------------------------------------------------------------------+

Campaign details
+-----------------------------------------------------------------------+
| Campaign name                                  [Edit] [Status action] |
| Description | Dates | Status                                          |
| Targeting: Industry [v] Location [v] Size [v] Minimum intent [___]    |
| [Preview matching companies] [Associate matches]                     |
| Metrics: target companies | associated | leads | converted | rate    |
| Open pipeline                                                        |
| Associated company list                                              |
+-----------------------------------------------------------------------+
```

Do not display email impressions, clicks or delivery metrics in the first release because those events are not collected.

## 8. Tasks and notifications

```text
Tasks
+-----------------------------------------------------------------------+
| Tasks                                                  [ + New task ] |
| Status [v] Assignee [v] Due date [v]                                  |
| Task | Related company/lead | Assignee | Due date | Status | Actions |
+-----------------------------------------------------------------------+

Notifications
+-----------------------------------------------------------------------+
| Notifications                                      [Mark all read]*   |
| Unread indicator                                                      |
| Event message | Related record | Time | Read/unread                  |
+-----------------------------------------------------------------------+
* Only add bulk mark-read if its API and authorization behavior are implemented.
```

## 9. Demonstration ERP tracking flow

```text
+-----------------------------------------------------------------------+
| Demo ERP                                                              |
| Select demo company [Choose a seeded company v]                       |
| [Continue demo]                                                       |
|                                                                       |
| Home | Products | Pricing | Brochure | Contact                       |
|                                                                       |
| Tracking state: Connected / Temporarily unavailable                   |
| Normal website actions remain usable if tracking is unavailable.     |
+-----------------------------------------------------------------------+
```

Company selection obtains a server-issued demo tracking token. The visitor is informed this is a demonstration identity selector, not automatic real-world company identification.

## 10. Responsive and accessibility rules

- Desktop: persistent sidebar and multi-column dashboard.
- Tablet: collapsible sidebar and reduced chart columns.
- Mobile: single-column content, compact navigation and horizontally scrollable data tables or card-based records.
- Every form control has a visible label; errors are associated with fields.
- Keyboard focus must be visible. Do not rely on color alone for status or intent classification.
- Tables need loading, empty, error and pagination states.
- Destructive/archive actions require confirmation and clear wording.
- Role-based navigation hides unavailable areas, while backend APIs remain the enforcement point.

## 11. Wireframe acceptance

- [x] Global shell and navigation hierarchy defined.
- [x] Login and core dashboard layout defined.
- [x] Company, contact and lead screens defined.
- [x] Campaign screens defined.
- [x] Tasks and notifications defined.
- [x] Demo ERP company-selection/tracking flow defined.
- [x] Responsive and accessibility baseline defined.

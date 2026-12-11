import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Pagination from '../../components/common/Pagination';
import StatusBadge from '../../components/common/StatusBadge';
import CompanyForm from '../../components/forms/CompanyForm';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';
import { fetchCompanyActivities } from '../../services/activityService';
import {
  archiveCompany,
  fetchCompanyById,
  fetchCompanyIntentBreakdown,
  recalculateCompanyIntent,
  updateCompany,
} from '../../services/companyService';
import { fetchContacts } from '../../services/contactService';
import { fetchLeads } from '../../services/leadService';
import {
  ACTIVITY_EVENT_TYPES,
  extractApiErrorMessage,
  formatActivityEventLabel,
  formatActivityMetadataSummary,
  formatIntentWindow,
  getIntentTone,
} from '../../utils/crmHelpers';

export default function CompanyDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const canViewLeads = [
    'Admin',
    'Sales Manager',
    'Sales Representative',
  ].includes(user?.role);

  const [company, setCompany] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [leads, setLeads] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [intentBreakdown, setIntentBreakdown] = useState(null);
  const [intentLoading, setIntentLoading] = useState(false);
  const [intentError, setIntentError] = useState('');
  const [activities, setActivities] = useState([]);
  const [activitiesPagination, setActivitiesPagination] = useState(null);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activitiesError, setActivitiesError] = useState('');
  const [activityEventFilter, setActivityEventFilter] = useState('');
  const [activityPage, setActivityPage] = useState(1);

  const loadActivities = useCallback(
    async ({ page = 1, eventType = '' } = {}) => {
      setActivitiesLoading(true);
      setActivitiesError('');
      try {
        const res = await fetchCompanyActivities(id, {
          page,
          limit: 10,
          ...(eventType ? { eventType } : {}),
        });
        setActivities(res.data?.items || []);
        setActivitiesPagination(res.data?.pagination || null);
      } catch (error) {
        setActivitiesError(
          extractApiErrorMessage(error, 'Failed to load activity history.')
        );
      } finally {
        setActivitiesLoading(false);
      }
    },
    [id]
  );

  const loadCompanyBundle = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [companyRes, contactsRes, leadsRes] = await Promise.all([
        fetchCompanyById(id),
        fetchContacts({ companyId: id, limit: 25 }),
        canViewLeads
          ? fetchLeads({ companyId: id, limit: 25 })
          : Promise.resolve({ data: { items: [] } }),
      ]);
      setCompany(companyRes.data?.company || null);
      setIntentBreakdown(companyRes.data?.intentBreakdown || null);
      setIntentError('');
      setContacts(contactsRes.data?.items || []);
      setLeads(leadsRes.data?.items || []);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to load company details.')
      );
    } finally {
      setIsLoading(false);
    }
  }, [id, canViewLeads]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchCompanyById(id),
      fetchContacts({ companyId: id, limit: 25 }),
      canViewLeads
        ? fetchLeads({ companyId: id, limit: 25 })
        : Promise.resolve({ data: { items: [] } }),
    ])
      .then(([companyRes, contactsRes, leadsRes]) => {
        if (cancelled) return;
        setCompany(companyRes.data?.company || null);
        setIntentBreakdown(companyRes.data?.intentBreakdown || null);
        setIntentError('');
        setContacts(contactsRes.data?.items || []);
        setLeads(leadsRes.data?.items || []);
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(
          extractApiErrorMessage(error, 'Failed to load company details.')
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, canViewLeads]);

  useEffect(() => {
    let cancelled = false;

    fetchCompanyActivities(id, { page: 1, limit: 10 })
      .then((res) => {
        if (cancelled) return;
        setActivities(res.data?.items || []);
        setActivitiesPagination(res.data?.pagination || null);
        setActivitiesError('');
      })
      .catch((error) => {
        if (cancelled) return;
        setActivitiesError(
          extractApiErrorMessage(error, 'Failed to load activity history.')
        );
      })
      .finally(() => {
        if (!cancelled) setActivitiesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleUpdate(payload) {
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await updateCompany(id, payload);
      setCompany(res.data?.company || null);
      setIsEditing(false);
      setFeedbackMessage('Company updated successfully.');
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to update company.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleArchive() {
    setIsSubmitting(true);
    setErrorMessage('');
    setFeedbackMessage('');
    try {
      const res = await archiveCompany(id);
      setCompany(res.data?.company || null);
      setFeedbackMessage(
        'Company archived (status set to Inactive). Linked contacts and leads were preserved.'
      );
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to archive company.')
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRefreshIntentBreakdown() {
    setIntentLoading(true);
    setIntentError('');
    try {
      const res = isAdmin
        ? await recalculateCompanyIntent(id)
        : await fetchCompanyIntentBreakdown(id);
      if (res.data?.company) {
        setCompany(res.data.company);
      }
      setIntentBreakdown(res.data?.breakdown || null);
      if (isAdmin) {
        setFeedbackMessage('Intent score recalculated from stored activities.');
      }
    } catch (error) {
      setIntentError(
        extractApiErrorMessage(error, 'Failed to load intent score breakdown.')
      );
    } finally {
      setIntentLoading(false);
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <div className="mp-breadcrumb">
          <Link to="/companies" className="mp-link">
            ← Back to Companies
          </Link>
        </div>

        {isLoading ? (
          <section className="mp-card" role="status">
            <p className="mp-lead">Loading company details...</p>
          </section>
        ) : errorMessage && !company ? (
          <section className="mp-card">
            <div className="mp-alert mp-alert--error" role="alert">
              {errorMessage}
            </div>
          </section>
        ) : company ? (
          <>
            <section className="mp-card">
              <div className="mp-section-header">
                <div>
                  <h1 className="mp-heading">{company.name}</h1>
                  <div className="mp-action-row mp-action-row--flush">
                    <StatusBadge status={company.status} />
                    <span className="mp-meta-val">
                      {company.industry || 'Industry unset'} ·{' '}
                      {company.location || 'Location unset'}
                    </span>
                  </div>
                </div>

                {isAdmin && (
                  <div className="mp-action-row mp-action-row--flush">
                    <button
                      type="button"
                      className="mp-btn"
                      onClick={() => {
                        setFormError('');
                        setIsEditing((prev) => !prev);
                      }}
                    >
                      {isEditing ? 'Cancel Edit' : 'Edit Company'}
                    </button>
                    {company.status !== 'Inactive' && (
                      <button
                        type="button"
                        className="mp-btn mp-btn--danger"
                        disabled={isSubmitting}
                        onClick={handleArchive}
                      >
                        Archive Company
                      </button>
                    )}
                  </div>
                )}
              </div>

              {feedbackMessage && (
                <div className="mp-alert mp-alert--success" role="status">
                  {feedbackMessage}
                </div>
              )}

              {errorMessage && (
                <div className="mp-alert mp-alert--error" role="alert">
                  {errorMessage}
                </div>
              )}

              {isEditing && isAdmin ? (
                <div className="mp-subcard">
                  <CompanyForm
                    key={company._id}
                    initialValues={company}
                    submitLabel="Save Changes"
                    onSubmit={handleUpdate}
                    onCancel={() => setIsEditing(false)}
                    isSubmitting={isSubmitting}
                    serverError={formError}
                  />
                </div>
              ) : (
                <div className="mp-meta-grid">
                  <div className="mp-meta-item">
                    <div className="mp-meta-key">Website</div>
                    <div className="mp-meta-val">{company.website || '—'}</div>
                  </div>
                  <div className="mp-meta-item">
                    <div className="mp-meta-key">Company Size</div>
                    <div className="mp-meta-val">
                      {company.companySize || '—'}
                    </div>
                  </div>
                  <div className="mp-meta-item">
                    <div className="mp-meta-key">Employees</div>
                    <div className="mp-meta-val">
                      {company.employeeCount ?? '—'}
                    </div>
                  </div>
                  <div className="mp-meta-item">
                    <div className="mp-meta-key">Annual Revenue</div>
                    <div className="mp-meta-val">
                      {company.annualRevenue !== undefined
                        ? `$${Number(company.annualRevenue).toLocaleString()}`
                        : '—'}
                    </div>
                  </div>
                  <div className="mp-meta-item">
                    <div className="mp-meta-key">Intent Score</div>
                    <div className="mp-meta-val">
                      <div className="mp-intent-row">
                        <span className="mp-intent-score">
                          {company.intentScore ?? 0} / 100
                        </span>
                        <StatusBadge
                          status={company.intentClassification || 'Low Intent'}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>

            <section className="mp-card">
              <div className="mp-section-header">
                <div>
                  <h2 className="mp-section-title">
                    Buying Intent Score Breakdown
                  </h2>
                  <p className="mp-lead">
                    {intentBreakdown
                      ? `${formatIntentWindow(
                          intentBreakdown.windowStart,
                          intentBreakdown.windowEnd
                        )} (30-day rolling window, no time decay)`
                      : 'Rolling 30-day deterministic scoring from accepted activities'}
                  </p>
                </div>
                <button
                  type="button"
                  className="mp-btn mp-btn--compact"
                  disabled={intentLoading}
                  onClick={handleRefreshIntentBreakdown}
                >
                  {intentLoading
                    ? 'Updating...'
                    : isAdmin
                      ? 'Recalculate Score'
                      : 'Refresh Breakdown'}
                </button>
              </div>

              {intentLoading ? (
                <p className="mp-empty-state" role="status">
                  Calculating intent score breakdown...
                </p>
              ) : intentError ? (
                <div className="mp-alert mp-alert--error" role="alert">
                  {intentError}
                </div>
              ) : !intentBreakdown ? (
                <p className="mp-empty-state">
                  Intent score breakdown is currently unavailable.
                </p>
              ) : (
                <>
                  <div className="mp-meta-grid">
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Normalized Score</div>
                      <div className="mp-meta-val">
                        <div className="mp-intent-cell">
                          <div className="mp-intent-row">
                            <span className="mp-intent-score">
                              {intentBreakdown.finalScore} / 100
                            </span>
                            <StatusBadge
                              status={intentBreakdown.classification}
                            />
                          </div>
                          <div className="mp-intent-meter">
                            <div
                              className={`mp-intent-meter-fill mp-intent-meter-fill--${getIntentTone(
                                intentBreakdown.classification
                              )}`}
                              style={{
                                width: `${intentBreakdown.finalScore}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Raw Weighted Total</div>
                      <div className="mp-meta-val">
                        {intentBreakdown.rawScore} pts
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Included Activities</div>
                      <div className="mp-meta-val">
                        {intentBreakdown.totalActivities}
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Repeated-Visit Bonuses</div>
                      <div className="mp-meta-val">
                        {intentBreakdown.repeatedVisitBonusCount} session
                        {intentBreakdown.repeatedVisitBonusCount === 1
                          ? ''
                          : 's'}{' '}
                        ({intentBreakdown.repeatedVisitPoints} pts · max{' '}
                        {intentBreakdown.repeatedVisitCapPerVisitor}/visitor)
                      </div>
                    </div>
                  </div>

                  {intentBreakdown.totalActivities === 0 ? (
                    <p className="mp-empty-state">
                      No website activities recorded within the rolling 30-day
                      window. Score is 0 (Low Intent).
                    </p>
                  ) : (
                    <div className="mp-table-wrap">
                      <table className="mp-table">
                        <thead>
                          <tr>
                            <th>Activity Type</th>
                            <th>Weight</th>
                            <th>Recorded Count</th>
                            <th>Credited</th>
                            <th>Points</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(intentBreakdown.breakdown || []).map((row) => (
                            <tr key={row.eventType}>
                              <td>{formatActivityEventLabel(row.eventType)}</td>
                              <td>+{row.weight}</td>
                              <td>{row.count}</td>
                              <td>
                                {row.eventType === 'repeated_visit'
                                  ? `${row.awardedCount} distinct sessions`
                                  : row.awardedCount}
                              </td>
                              <td>
                                <strong>{row.points}</strong>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </section>

            <section className="mp-card">
              <div className="mp-section-header">
                <h2 className="mp-section-title">
                  Associated Contacts ({contacts.length})
                </h2>
                <Link to="/contacts" className="mp-btn mp-btn--compact">
                  Manage Contacts
                </Link>
              </div>
              {contacts.length === 0 ? (
                <p className="mp-empty-state">
                  No contacts associated with this company.
                </p>
              ) : (
                <div className="mp-table-wrap">
                  <table className="mp-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Designation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {contacts.map((contact) => (
                        <tr key={contact._id}>
                          <td>
                            <Link
                              to={`/contacts/${contact._id}`}
                              className="mp-link"
                            >
                              {contact.firstName} {contact.lastName}
                            </Link>
                          </td>
                          <td>{contact.email}</td>
                          <td>{contact.designation || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {canViewLeads && (
              <section className="mp-card">
                <div className="mp-section-header">
                  <h2 className="mp-section-title">
                    Associated Leads ({leads.length})
                  </h2>
                  <div className="mp-action-row mp-action-row--flush">
                    <button
                      type="button"
                      className="mp-btn mp-btn--compact"
                      onClick={loadCompanyBundle}
                    >
                      Refresh
                    </button>
                    <Link to="/leads" className="mp-btn mp-btn--compact">
                      Manage Leads
                    </Link>
                  </div>
                </div>
                {leads.length === 0 ? (
                  <p className="mp-empty-state">
                    No accessible leads associated with this company.
                  </p>
                ) : (
                  <div className="mp-table-wrap">
                    <table className="mp-table">
                      <thead>
                        <tr>
                          <th>Title</th>
                          <th>Status</th>
                          <th>Assignee</th>
                          <th>Estimated Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leads.map((lead) => (
                          <tr key={lead._id}>
                            <td>
                              <Link
                                to={`/leads/${lead._id}`}
                                className="mp-link"
                              >
                                {lead.title}
                              </Link>
                            </td>
                            <td>
                              <StatusBadge status={lead.status} />
                            </td>
                            <td>{lead.assignedTo?.name || 'Unassigned'}</td>
                            <td>
                              {lead.estimatedValue !== undefined
                                ? `$${Number(lead.estimatedValue).toLocaleString()}`
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            <section className="mp-card">
              <div className="mp-section-header">
                <h2 className="mp-section-title">
                  Website Activity History (
                  {activitiesPagination?.total ?? activities.length})
                </h2>
                <div className="mp-action-row mp-action-row--flush">
                  <select
                    className="mp-input"
                    aria-label="Filter activities by event type"
                    value={activityEventFilter}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      setActivityEventFilter(nextType);
                      setActivityPage(1);
                      loadActivities({ page: 1, eventType: nextType });
                    }}
                  >
                    <option value="">All Event Types</option>
                    {ACTIVITY_EVENT_TYPES.map((eventType) => (
                      <option key={eventType} value={eventType}>
                        {formatActivityEventLabel(eventType)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="mp-btn mp-btn--compact"
                    disabled={activitiesLoading}
                    onClick={() =>
                      loadActivities({
                        page: activityPage,
                        eventType: activityEventFilter,
                      })
                    }
                  >
                    Refresh
                  </button>
                </div>
              </div>

              {activitiesLoading ? (
                <p className="mp-empty-state" role="status">
                  Loading website activity history...
                </p>
              ) : activitiesError ? (
                <div className="mp-alert mp-alert--error" role="alert">
                  {activitiesError}
                </div>
              ) : activities.length === 0 ? (
                <p className="mp-empty-state">
                  No website activity recorded for this company yet.
                </p>
              ) : (
                <>
                  <div className="mp-table-wrap">
                    <table className="mp-table">
                      <thead>
                        <tr>
                          <th>Timestamp</th>
                          <th>Event Type</th>
                          <th>Page</th>
                          <th>Visitor ID</th>
                          <th>Session ID</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activities.map((activity) => (
                          <tr key={activity._id}>
                            <td>
                              {activity.timestamp
                                ? new Date(activity.timestamp).toLocaleString()
                                : '—'}
                            </td>
                            <td>
                              <StatusBadge
                                status={formatActivityEventLabel(
                                  activity.eventType
                                )}
                              />
                            </td>
                            <td>{activity.page || '—'}</td>
                            <td>{activity.visitorId}</td>
                            <td>{activity.sessionId || '—'}</td>
                            <td>
                              {formatActivityMetadataSummary(
                                activity.eventMetadata
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    pagination={activitiesPagination}
                    disabled={activitiesLoading}
                    onPageChange={(nextPage) => {
                      setActivityPage(nextPage);
                      loadActivities({
                        page: nextPage,
                        eventType: activityEventFilter,
                      });
                    }}
                  />
                </>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}

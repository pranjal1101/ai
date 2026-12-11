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
  updateCompany,
} from '../../services/companyService';
import { fetchContacts } from '../../services/contactService';
import { fetchLeads } from '../../services/leadService';
import {
  ACTIVITY_EVENT_TYPES,
  extractApiErrorMessage,
  formatActivityEventLabel,
  formatActivityMetadataSummary,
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
                      {company.intentScore} ({company.intentClassification})
                    </div>
                  </div>
                </div>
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

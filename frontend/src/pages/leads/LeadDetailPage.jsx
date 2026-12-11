import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import StatusBadge from '../../components/common/StatusBadge';
import LeadForm from '../../components/forms/LeadForm';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';
import { fetchCompanies } from '../../services/companyService';
import { fetchContacts } from '../../services/contactService';
import {
  assignLead,
  fetchEligibleAssignees,
  fetchLeadById,
  updateLead,
  updateLeadStatus,
} from '../../services/leadService';
import {
  extractApiErrorMessage,
  getAvailableLeadTransitions,
  requiresStatusChangeReason,
  validateLeadStatusUpdate,
} from '../../utils/crmHelpers';

export default function LeadDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';

  const [lead, setLead] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [nextStatus, setNextStatus] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchLeadById(id),
      fetchCompanies({ limit: 100, sortBy: 'name', sortOrder: 'asc' }),
      fetchContacts({ limit: 100, sortBy: 'firstName', sortOrder: 'asc' }),
      isAdmin
        ? fetchEligibleAssignees()
        : Promise.resolve({ data: { assignees: [] } }),
    ])
      .then(([leadRes, companiesRes, contactsRes, assigneesRes]) => {
        if (cancelled) return;
        const loadedLead = leadRes.data?.lead || null;
        setLead(loadedLead);
        setSelectedAssignee(loadedLead?.assignedTo?._id || '');
        setCompanies(companiesRes.data?.items || []);
        setContacts(contactsRes.data?.items || []);
        setAssignees(assigneesRes.data?.assignees || []);
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(
          extractApiErrorMessage(error, 'Failed to load lead details.')
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isAdmin]);

  const availableTransitions = lead
    ? getAvailableLeadTransitions(lead.status, user?.role)
    : [];
  const needsReason =
    lead && requiresStatusChangeReason(lead.status, nextStatus);

  async function handleUpdateLead(payload) {
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await updateLead(id, payload);
      setLead(res.data?.lead || null);
      setIsEditing(false);
      setFeedbackMessage('Lead updated successfully.');
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to update lead.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAssignSubmit(event) {
    event.preventDefault();
    if (!selectedAssignee) {
      setErrorMessage('Select an active Sales Representative to assign.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    setFeedbackMessage('');
    try {
      const res = await assignLead(id, selectedAssignee);
      const updated = res.data?.lead || null;
      setLead(updated);
      setFeedbackMessage(
        `Lead assigned to ${updated?.assignedTo?.name || 'selected representative'}.`
      );
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to assign lead.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStatusSubmit(event) {
    event.preventDefault();
    setStatusError('');
    setFeedbackMessage('');

    const validationError = validateLeadStatusUpdate({
      fromStatus: lead?.status,
      toStatus: nextStatus,
      reason: statusReason,
      userRole: user?.role,
    });
    if (validationError) {
      setStatusError(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateLeadStatus(id, {
        status: nextStatus,
        reason: statusReason.trim() || undefined,
      });
      setLead(res.data?.lead || null);
      setNextStatus('');
      setStatusReason('');
      setFeedbackMessage(`Lead status updated to ${res.data?.lead?.status}.`);
    } catch (error) {
      setStatusError(
        extractApiErrorMessage(error, 'Failed to update lead status.')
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
          <Link to="/leads" className="mp-link">
            ← Back to Leads
          </Link>
        </div>

        {isLoading ? (
          <section className="mp-card" role="status">
            <p className="mp-lead">Loading lead details...</p>
          </section>
        ) : errorMessage && !lead ? (
          <section className="mp-card">
            <div className="mp-alert mp-alert--error" role="alert">
              {errorMessage}
            </div>
          </section>
        ) : lead ? (
          <>
            <section className="mp-card">
              <div className="mp-section-header">
                <div>
                  <h1 className="mp-heading">{lead.title}</h1>
                  <div className="mp-action-row mp-action-row--flush">
                    <StatusBadge status={lead.status} />
                    <span className="mp-meta-val">
                      Assignee: {lead.assignedTo?.name || 'Unassigned'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="mp-btn"
                  onClick={() => {
                    setFormError('');
                    setIsEditing((prev) => !prev);
                  }}
                >
                  {isEditing ? 'Cancel Edit' : 'Edit Lead'}
                </button>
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

              {isEditing ? (
                <div className="mp-subcard">
                  <LeadForm
                    key={lead._id}
                    initialValues={lead}
                    companies={companies}
                    contacts={contacts}
                    isEdit
                    submitLabel="Save Changes"
                    onSubmit={handleUpdateLead}
                    onCancel={() => setIsEditing(false)}
                    isSubmitting={isSubmitting}
                    serverError={formError}
                  />
                </div>
              ) : (
                <>
                  <div className="mp-meta-grid">
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Company</div>
                      <div className="mp-meta-val">
                        {lead.companyId ? (
                          <Link
                            to={`/companies/${lead.companyId._id}`}
                            className="mp-link"
                          >
                            {lead.companyId.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Contact</div>
                      <div className="mp-meta-val">
                        {lead.contactId ? (
                          <Link
                            to={`/contacts/${lead.contactId._id}`}
                            className="mp-link"
                          >
                            {lead.contactId.firstName} {lead.contactId.lastName}{' '}
                            ({lead.contactId.email})
                          </Link>
                        ) : (
                          '—'
                        )}
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Assigned To</div>
                      <div className="mp-meta-val">
                        {lead.assignedTo
                          ? `${lead.assignedTo.name} (${lead.assignedTo.email})`
                          : 'Unassigned'}
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Estimated Value</div>
                      <div className="mp-meta-val">
                        {lead.estimatedValue !== undefined
                          ? `$${Number(lead.estimatedValue).toLocaleString()}`
                          : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="mp-subcard">
                    <div className="mp-meta-key">Notes</div>
                    {lead.notes ? (
                      <pre className="mp-code-block">{lead.notes}</pre>
                    ) : (
                      <p className="mp-empty-state">No notes added yet.</p>
                    )}
                  </div>
                </>
              )}
            </section>

            <section className="mp-card">
              <h2 className="mp-section-title">Lead Status Management</h2>
              {statusError && (
                <div className="mp-alert mp-alert--error" role="alert">
                  {statusError}
                </div>
              )}

              {availableTransitions.length === 0 ? (
                <p className="mp-empty-state">
                  Status "{lead.status}" is terminal for your role and cannot be
                  changed.
                </p>
              ) : (
                <form className="mp-form" onSubmit={handleStatusSubmit}>
                  <div className="mp-form-grid">
                    <div className="mp-field">
                      <label className="mp-label" htmlFor="lead-next-status">
                        Transition From {lead.status} To
                      </label>
                      <select
                        id="lead-next-status"
                        className="mp-input"
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value)}
                        disabled={isSubmitting}
                      >
                        <option value="">Select next status...</option>
                        {availableTransitions.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>

                    {needsReason && (
                      <div className="mp-field">
                        <label
                          className="mp-label"
                          htmlFor="lead-status-reason"
                        >
                          Reason *
                        </label>
                        <input
                          id="lead-status-reason"
                          type="text"
                          className="mp-input"
                          placeholder="Required to reopen Lost or override Converted"
                          value={statusReason}
                          onChange={(e) => setStatusReason(e.target.value)}
                          disabled={isSubmitting}
                        />
                      </div>
                    )}
                  </div>

                  <div className="mp-action-row mp-action-row--flush">
                    <button
                      type="submit"
                      className="mp-btn mp-btn--primary"
                      disabled={isSubmitting}
                    >
                      Update Status
                    </button>
                  </div>
                </form>
              )}
            </section>

            {isAdmin && (
              <section className="mp-card">
                <h2 className="mp-section-title">Lead Assignment</h2>
                <form className="mp-form" onSubmit={handleAssignSubmit}>
                  <div className="mp-form-grid">
                    <div className="mp-field">
                      <label className="mp-label" htmlFor="lead-assign-rep">
                        Active Sales Representative
                      </label>
                      <select
                        id="lead-assign-rep"
                        className="mp-input"
                        value={selectedAssignee}
                        onChange={(e) => setSelectedAssignee(e.target.value)}
                        disabled={isSubmitting}
                      >
                        <option value="">Select representative...</option>
                        {assignees.map((rep) => (
                          <option key={rep._id} value={rep._id}>
                            {rep.name} ({rep.email})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="mp-action-row mp-action-row--flush">
                    <button
                      type="submit"
                      className="mp-btn mp-btn--primary"
                      disabled={isSubmitting}
                    >
                      Assign Lead
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section className="mp-card">
              <h2 className="mp-section-title">Status History</h2>
              {(lead.statusHistory || []).length === 0 ? (
                <p className="mp-empty-state">
                  No status changes recorded yet.
                </p>
              ) : (
                <div className="mp-table-wrap">
                  <table className="mp-table">
                    <thead>
                      <tr>
                        <th>Timestamp</th>
                        <th>From</th>
                        <th>To</th>
                        <th>Changed By</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...lead.statusHistory].reverse().map((entry, idx) => (
                        <tr key={`${entry.changedAt || idx}-${idx}`}>
                          <td>
                            {entry.changedAt
                              ? new Date(entry.changedAt).toLocaleString()
                              : '—'}
                          </td>
                          <td>
                            <StatusBadge status={entry.previousStatus} />
                          </td>
                          <td>
                            <StatusBadge status={entry.newStatus} />
                          </td>
                          <td>
                            {entry.changedByName
                              ? `${entry.changedByName}${
                                  entry.changedByRole
                                    ? ` (${entry.changedByRole})`
                                    : ''
                                }`
                              : '—'}
                          </td>
                          <td>{entry.reason || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}

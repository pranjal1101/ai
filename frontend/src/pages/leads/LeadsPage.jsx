import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../../components/common/Pagination';
import StatusBadge from '../../components/common/StatusBadge';
import LeadForm from '../../components/forms/LeadForm';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';
import { fetchCompanies } from '../../services/companyService';
import { fetchContacts } from '../../services/contactService';
import {
  createLead,
  fetchEligibleAssignees,
  fetchLeads,
} from '../../services/leadService';
import {
  extractApiErrorMessage,
  LEAD_STATUSES,
} from '../../utils/crmHelpers';

const INITIAL_FILTERS = {
  search: '',
  status: '',
  companyId: '',
  assignedTo: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  page: 1,
  limit: 10,
};

function buildQueryParams(filters) {
  const params = {
    page: filters.page,
    limit: filters.limit,
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
  };
  if (filters.search.trim()) params.search = filters.search.trim();
  if (filters.status) params.status = filters.status;
  if (filters.companyId) params.companyId = filters.companyId;
  if (filters.assignedTo) params.assignedTo = filters.assignedTo;
  return params;
}

export default function LeadsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const canCreate = isAdmin || user?.role === 'Sales Representative';

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [leads, setLeads] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const loadLeads = useCallback(async (activeFilters) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await fetchLeads(buildQueryParams(activeFilters));
      setLeads(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to load leads.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchLeads(buildQueryParams(INITIAL_FILTERS)),
      fetchCompanies({ limit: 100, sortBy: 'name', sortOrder: 'asc' }),
      fetchContacts({ limit: 100, sortBy: 'firstName', sortOrder: 'asc' }),
      isAdmin
        ? fetchEligibleAssignees()
        : Promise.resolve({ data: { assignees: [] } }),
    ])
      .then(([leadsRes, companiesRes, contactsRes, assigneesRes]) => {
        if (cancelled) return;
        setLeads(leadsRes.data?.items || []);
        setPagination(leadsRes.data?.pagination || null);
        setCompanies(companiesRes.data?.items || []);
        setContacts(contactsRes.data?.items || []);
        setAssignees(assigneesRes.data?.assignees || []);
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(extractApiErrorMessage(error, 'Failed to load leads.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  function handleFilterSubmit(event) {
    event.preventDefault();
    const nextFilters = { ...filters, page: 1 };
    setFilters(nextFilters);
    loadLeads(nextFilters);
  }

  function handleDropdownFilter(name, value) {
    const nextFilters = { ...filters, [name]: value, page: 1 };
    setFilters(nextFilters);
    loadLeads(nextFilters);
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    loadLeads(INITIAL_FILTERS);
  }

  function handlePageChange(nextPage) {
    const nextFilters = { ...filters, page: nextPage };
    setFilters(nextFilters);
    loadLeads(nextFilters);
  }

  async function handleCreateLead(payload) {
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await createLead(payload);
      setShowCreateForm(false);
      setFeedbackMessage(
        `Lead "${res.data?.lead?.title}" created with status ${res.data?.lead?.status}.`
      );
      await loadLeads(filters);
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to create lead.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card">
          <div className="mp-section-header">
            <div>
              <h1 className="mp-heading">Leads</h1>
              <p className="mp-lead">
                Track sales opportunities, assignments, and pipeline status.
              </p>
            </div>
            {canCreate && (
              <button
                type="button"
                className="mp-btn mp-btn--primary"
                onClick={() => {
                  setFormError('');
                  setShowCreateForm((prev) => !prev);
                }}
              >
                {showCreateForm ? 'Close Form' : 'Add Lead'}
              </button>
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

          {showCreateForm && canCreate && (
            <div className="mp-subcard">
              <h2 className="mp-section-title">New Lead</h2>
              <LeadForm
                key="create-lead"
                companies={companies}
                contacts={contacts}
                assignees={assignees}
                showAssigneeField={isAdmin}
                submitLabel="Create Lead"
                onSubmit={handleCreateLead}
                onCancel={() => setShowCreateForm(false)}
                isSubmitting={isSubmitting}
                serverError={formError}
              />
            </div>
          )}

          <form className="mp-filter-bar" onSubmit={handleFilterSubmit}>
            <input
              type="text"
              className="mp-input"
              placeholder="Search title or notes..."
              aria-label="Search leads"
              value={filters.search}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, search: e.target.value }))
              }
            />
            <select
              className="mp-input"
              aria-label="Filter by status"
              value={filters.status}
              onChange={(e) => handleDropdownFilter('status', e.target.value)}
            >
              <option value="">All Statuses</option>
              {LEAD_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <select
              className="mp-input"
              aria-label="Filter by company"
              value={filters.companyId}
              onChange={(e) => handleDropdownFilter('companyId', e.target.value)}
            >
              <option value="">All Companies</option>
              {companies.map((company) => (
                <option key={company._id} value={company._id}>
                  {company.name}
                </option>
              ))}
            </select>
            {isAdmin && (
              <select
                className="mp-input"
                aria-label="Filter by assignee"
                value={filters.assignedTo}
                onChange={(e) =>
                  handleDropdownFilter('assignedTo', e.target.value)
                }
              >
                <option value="">All Assignees</option>
                {assignees.map((rep) => (
                  <option key={rep._id} value={rep._id}>
                    {rep.name}
                  </option>
                ))}
              </select>
            )}
            <select
              className="mp-input"
              aria-label="Sort by"
              value={filters.sortBy}
              onChange={(e) => handleDropdownFilter('sortBy', e.target.value)}
            >
              <option value="createdAt">Newest First</option>
              <option value="title">Title</option>
              <option value="status">Status</option>
              <option value="estimatedValue">Estimated Value</option>
            </select>
            <select
              className="mp-input"
              aria-label="Sort order"
              value={filters.sortOrder}
              onChange={(e) =>
                handleDropdownFilter('sortOrder', e.target.value)
              }
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
            <div className="mp-action-row mp-action-row--flush">
              <button type="submit" className="mp-btn">
                Apply
              </button>
              <button
                type="button"
                className="mp-btn"
                onClick={handleResetFilters}
              >
                Reset
              </button>
            </div>
          </form>

          {isLoading ? (
            <p className="mp-empty-state" role="status">
              Loading leads...
            </p>
          ) : leads.length === 0 ? (
            <p className="mp-empty-state">
              No leads match your current criteria or permissions.
            </p>
          ) : (
            <div className="mp-table-wrap">
              <table className="mp-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Company</th>
                    <th>Contact</th>
                    <th>Assignee</th>
                    <th>Status</th>
                    <th>Value</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => (
                    <tr key={lead._id}>
                      <td>
                        <Link to={`/leads/${lead._id}`} className="mp-link">
                          {lead.title}
                        </Link>
                      </td>
                      <td>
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
                      </td>
                      <td>
                        {lead.contactId ? (
                          <Link
                            to={`/contacts/${lead.contactId._id}`}
                            className="mp-link"
                          >
                            {lead.contactId.firstName} {lead.contactId.lastName}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>{lead.assignedTo?.name || 'Unassigned'}</td>
                      <td>
                        <StatusBadge status={lead.status} />
                      </td>
                      <td>
                        {lead.estimatedValue !== undefined
                          ? `$${Number(lead.estimatedValue).toLocaleString()}`
                          : '—'}
                      </td>
                      <td>
                        <Link
                          to={`/leads/${lead._id}`}
                          className="mp-btn mp-btn--compact"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            pagination={pagination}
            onPageChange={handlePageChange}
            disabled={isLoading}
          />
        </section>
      </main>
    </div>
  );
}

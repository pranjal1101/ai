import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../../components/common/Pagination';
import ContactForm from '../../components/forms/ContactForm';
import AppHeader from '../../components/layout/AppHeader';
import { fetchCompanies } from '../../services/companyService';
import {
  createContact,
  deleteContact,
  fetchContacts,
} from '../../services/contactService';
import { extractApiErrorMessage } from '../../utils/crmHelpers';

const INITIAL_FILTERS = {
  search: '',
  companyId: '',
  page: 1,
  limit: 10,
};

function buildQueryParams(filters) {
  const params = {
    page: filters.page,
    limit: filters.limit,
  };
  if (filters.search.trim()) params.search = filters.search.trim();
  if (filters.companyId) params.companyId = filters.companyId;
  return params;
}

export default function ContactsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [contacts, setContacts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const loadContacts = useCallback(async (activeFilters) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await fetchContacts(buildQueryParams(activeFilters));
      setContacts(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to load contacts.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchContacts(buildQueryParams(INITIAL_FILTERS)),
      fetchCompanies({ limit: 100, sortBy: 'name', sortOrder: 'asc' }),
    ])
      .then(([contactsRes, companiesRes]) => {
        if (cancelled) return;
        setContacts(contactsRes.data?.items || []);
        setPagination(contactsRes.data?.pagination || null);
        setCompanies(companiesRes.data?.items || []);
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(
          extractApiErrorMessage(error, 'Failed to load contacts.')
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function handleFilterSubmit(event) {
    event.preventDefault();
    const nextFilters = { ...filters, page: 1 };
    setFilters(nextFilters);
    loadContacts(nextFilters);
  }

  function handleCompanyFilterChange(companyId) {
    const nextFilters = { ...filters, companyId, page: 1 };
    setFilters(nextFilters);
    loadContacts(nextFilters);
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    loadContacts(INITIAL_FILTERS);
  }

  function handlePageChange(nextPage) {
    const nextFilters = { ...filters, page: nextPage };
    setFilters(nextFilters);
    loadContacts(nextFilters);
  }

  async function handleCreateContact(payload) {
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await createContact(payload);
      const created = res.data?.contact;
      setShowCreateForm(false);
      setFeedbackMessage(
        `Contact "${created?.firstName} ${created?.lastName}" created successfully.`
      );
      await loadContacts(filters);
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to create contact.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteContact(contact) {
    setDeletingId(contact._id);
    setErrorMessage('');
    setFeedbackMessage('');
    try {
      await deleteContact(contact._id);
      setFeedbackMessage(
        `Contact "${contact.firstName} ${contact.lastName}" deleted.`
      );
      await loadContacts(filters);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to delete contact.')
      );
    } finally {
      setDeletingId('');
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card">
          <div className="mp-section-header">
            <div>
              <h1 className="mp-heading">Contacts</h1>
              <p className="mp-lead">
                Manage individuals associated with target companies.
              </p>
            </div>
            <button
              type="button"
              className="mp-btn mp-btn--primary"
              onClick={() => {
                setFormError('');
                setShowCreateForm((prev) => !prev);
              }}
            >
              {showCreateForm ? 'Close Form' : 'Add Contact'}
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

          {showCreateForm && (
            <div className="mp-subcard">
              <h2 className="mp-section-title">New Contact</h2>
              <ContactForm
                key="create-contact"
                companies={companies}
                submitLabel="Create Contact"
                onSubmit={handleCreateContact}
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
              placeholder="Search name or email..."
              aria-label="Search contacts"
              value={filters.search}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, search: e.target.value }))
              }
            />
            <select
              className="mp-input"
              aria-label="Filter by company"
              value={filters.companyId}
              onChange={(e) => handleCompanyFilterChange(e.target.value)}
            >
              <option value="">All Companies</option>
              {companies.map((company) => (
                <option key={company._id} value={company._id}>
                  {company.name}
                </option>
              ))}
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
              Loading contacts...
            </p>
          ) : contacts.length === 0 ? (
            <p className="mp-empty-state">
              No contacts match your current criteria or permissions.
            </p>
          ) : (
            <div className="mp-table-wrap">
              <table className="mp-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Designation</th>
                    <th>Company</th>
                    <th>Actions</th>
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
                      <td>{contact.phone || '—'}</td>
                      <td>{contact.designation || '—'}</td>
                      <td>
                        {contact.companyId ? (
                          <Link
                            to={`/companies/${contact.companyId._id}`}
                            className="mp-link"
                          >
                            {contact.companyId.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div className="mp-action-row mp-action-row--flush">
                          <Link
                            to={`/contacts/${contact._id}`}
                            className="mp-btn mp-btn--compact"
                          >
                            View
                          </Link>
                          <button
                            type="button"
                            className="mp-btn mp-btn--compact mp-btn--danger"
                            disabled={deletingId === contact._id}
                            onClick={() => handleDeleteContact(contact)}
                          >
                            {deletingId === contact._id
                              ? 'Deleting...'
                              : 'Delete'}
                          </button>
                        </div>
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

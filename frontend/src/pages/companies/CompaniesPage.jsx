import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../../components/common/Pagination';
import StatusBadge from '../../components/common/StatusBadge';
import CompanyForm from '../../components/forms/CompanyForm';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';
import {
  archiveCompany,
  createCompany,
  fetchCompanies,
} from '../../services/companyService';
import {
  buildCompanyListQuery,
  COMPANY_STATUSES,
  extractApiErrorMessage,
  getIntentTone,
  INTENT_CLASSIFICATIONS,
} from '../../utils/crmHelpers';

const INITIAL_FILTERS = {
  search: '',
  industry: '',
  location: '',
  status: '',
  intentClassification: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  page: 1,
  limit: 10,
};

export default function CompaniesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [archivingId, setArchivingId] = useState('');

  const loadCompanies = useCallback(async (activeFilters) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await fetchCompanies(buildCompanyListQuery(activeFilters));
      setCompanies(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to load companies.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchCompanies(buildCompanyListQuery(INITIAL_FILTERS))
      .then((res) => {
        if (cancelled) return;
        setCompanies(res.data?.items || []);
        setPagination(res.data?.pagination || null);
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(
          extractApiErrorMessage(error, 'Failed to load companies.')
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
    loadCompanies(nextFilters);
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    loadCompanies(INITIAL_FILTERS);
  }

  function handleSortOrStatusChange(name, value) {
    const nextFilters = { ...filters, [name]: value, page: 1 };
    setFilters(nextFilters);
    loadCompanies(nextFilters);
  }

  function handlePageChange(nextPage) {
    const nextFilters = { ...filters, page: nextPage };
    setFilters(nextFilters);
    loadCompanies(nextFilters);
  }

  async function handleCreateCompany(payload) {
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await createCompany(payload);
      setShowCreateForm(false);
      setFeedbackMessage(
        `Company "${res.data?.company?.name}" created successfully.`
      );
      await loadCompanies(filters);
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to create company.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleArchiveCompany(company) {
    setArchivingId(company._id);
    setFeedbackMessage('');
    setErrorMessage('');
    try {
      await archiveCompany(company._id);
      setFeedbackMessage(
        `Company "${company.name}" archived (status set to Inactive).`
      );
      await loadCompanies(filters);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to archive company.')
      );
    } finally {
      setArchivingId('');
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card">
          <div className="mp-section-header">
            <div>
              <h1 className="mp-heading">Companies</h1>
              <p className="mp-lead">
                Manage target business accounts, filtering, and account status.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                className="mp-btn mp-btn--primary"
                onClick={() => {
                  setFormError('');
                  setShowCreateForm((prev) => !prev);
                }}
              >
                {showCreateForm ? 'Close Form' : 'Add Company'}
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

          {showCreateForm && isAdmin && (
            <div className="mp-subcard">
              <h2 className="mp-section-title">New Company</h2>
              <CompanyForm
                key="create-company"
                submitLabel="Create Company"
                onSubmit={handleCreateCompany}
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
              placeholder="Search by company name..."
              aria-label="Search companies"
              value={filters.search}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, search: e.target.value }))
              }
            />
            <input
              type="text"
              className="mp-input"
              placeholder="Filter industry..."
              aria-label="Filter by industry"
              value={filters.industry}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, industry: e.target.value }))
              }
            />
            <input
              type="text"
              className="mp-input"
              placeholder="Filter location..."
              aria-label="Filter by location"
              value={filters.location}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, location: e.target.value }))
              }
            />
            <select
              className="mp-input"
              aria-label="Filter by status"
              value={filters.status}
              onChange={(e) => handleSortOrStatusChange('status', e.target.value)}
            >
              <option value="">All Statuses</option>
              {COMPANY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <select
              className="mp-input"
              aria-label="Filter by intent classification"
              value={filters.intentClassification}
              onChange={(e) =>
                handleSortOrStatusChange('intentClassification', e.target.value)
              }
            >
              <option value="">All Intent Levels</option>
              {INTENT_CLASSIFICATIONS.map((classification) => (
                <option key={classification} value={classification}>
                  {classification}
                </option>
              ))}
            </select>
            <select
              className="mp-input"
              aria-label="Sort by"
              value={filters.sortBy}
              onChange={(e) => handleSortOrStatusChange('sortBy', e.target.value)}
            >
              <option value="createdAt">Newest First</option>
              <option value="name">Name</option>
              <option value="industry">Industry</option>
              <option value="location">Location</option>
              <option value="status">Status</option>
              <option value="intentScore">Intent Score</option>
            </select>
            <select
              className="mp-input"
              aria-label="Sort order"
              value={filters.sortOrder}
              onChange={(e) =>
                handleSortOrStatusChange('sortOrder', e.target.value)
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
              Loading companies...
            </p>
          ) : companies.length === 0 ? (
            <p className="mp-empty-state">
              No companies match your current criteria or permissions.
            </p>
          ) : (
            <div className="mp-table-wrap">
              <table className="mp-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Industry</th>
                    <th>Location</th>
                    <th>Size</th>
                    <th>Status</th>
                    <th>Buying Intent</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {companies.map((company) => {
                    const score = Number.isFinite(Number(company.intentScore))
                      ? Math.max(0, Math.min(100, Number(company.intentScore)))
                      : 0;
                    const classification =
                      company.intentClassification || 'Low Intent';
                    const tone = getIntentTone(classification);
                    return (
                      <tr key={company._id}>
                        <td>
                          <Link
                            to={`/companies/${company._id}`}
                            className="mp-link"
                          >
                            {company.name}
                          </Link>
                        </td>
                        <td>{company.industry || '—'}</td>
                        <td>{company.location || '—'}</td>
                        <td>{company.companySize || '—'}</td>
                        <td>
                          <StatusBadge status={company.status} />
                        </td>
                        <td>
                          <div className="mp-intent-cell">
                            <div className="mp-intent-row">
                              <span className="mp-intent-score">
                                {score} / 100
                              </span>
                              <StatusBadge status={classification} />
                            </div>
                            <div
                              className="mp-intent-meter"
                              aria-label={`Intent score ${score} out of 100`}
                            >
                              <div
                                className={`mp-intent-meter-fill mp-intent-meter-fill--${tone}`}
                                style={{ width: `${score}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="mp-action-row mp-action-row--flush">
                            <Link
                              to={`/companies/${company._id}`}
                              className="mp-btn mp-btn--compact"
                            >
                              View
                            </Link>
                            {isAdmin && company.status !== 'Inactive' && (
                              <button
                                type="button"
                                className="mp-btn mp-btn--compact mp-btn--danger"
                                disabled={archivingId === company._id}
                                onClick={() => handleArchiveCompany(company)}
                              >
                                {archivingId === company._id
                                  ? 'Archiving...'
                                  : 'Archive'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../../components/common/Pagination';
import StatusBadge from '../../components/common/StatusBadge';
import CampaignForm from '../../components/forms/CampaignForm';
import AppHeader from '../../components/layout/AppHeader';
import {
  createCampaign,
  fetchCampaigns,
  previewMatchingCompanies,
} from '../../services/campaignService';
import {
  buildCampaignListQuery,
  CAMPAIGN_STATUSES,
  extractApiErrorMessage,
} from '../../utils/crmHelpers';

const INITIAL_FILTERS = {
  search: '',
  status: '',
  targetIndustry: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  page: 1,
  limit: 10,
};

export default function CampaignsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [campaigns, setCampaigns] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [previewResult, setPreviewResult] = useState(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  const loadCampaigns = useCallback(async (activeFilters) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await fetchCampaigns(buildCampaignListQuery(activeFilters));
      setCampaigns(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to load campaigns.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchCampaigns(buildCampaignListQuery(INITIAL_FILTERS))
      .then((res) => {
        if (cancelled) return;
        setCampaigns(res.data?.items || []);
        setPagination(res.data?.pagination || null);
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(
          extractApiErrorMessage(error, 'Failed to load campaigns.')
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
    loadCampaigns(nextFilters);
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    loadCampaigns(INITIAL_FILTERS);
  }

  function handleDropdownChange(name, value) {
    const nextFilters = { ...filters, [name]: value, page: 1 };
    setFilters(nextFilters);
    loadCampaigns(nextFilters);
  }

  function handlePageChange(nextPage) {
    const nextFilters = { ...filters, page: nextPage };
    setFilters(nextFilters);
    loadCampaigns(nextFilters);
  }

  async function handlePreviewMatches(criteria) {
    setIsPreviewLoading(true);
    setPreviewError('');
    try {
      const res = await previewMatchingCompanies(criteria);
      setPreviewResult(res.data || null);
    } catch (error) {
      setPreviewError(
        extractApiErrorMessage(error, 'Failed to preview matching companies.')
      );
    } finally {
      setIsPreviewLoading(false);
    }
  }

  async function handleCreateCampaign(payload) {
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await createCampaign(payload);
      setShowCreateForm(false);
      setPreviewResult(null);
      setFeedbackMessage(
        `Campaign "${res.data?.campaign?.name}" created successfully.`
      );
      await loadCampaigns(filters);
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to create campaign.'));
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
              <h1 className="mp-heading">Campaigns</h1>
              <p className="mp-lead">
                Define target audiences, identify high-intent accounts, and track campaign outcomes.
              </p>
            </div>
            <button
              type="button"
              className="mp-btn mp-btn--primary"
              onClick={() => {
                setFormError('');
                setPreviewError('');
                setShowCreateForm((prev) => !prev);
              }}
            >
              {showCreateForm ? 'Close Form' : 'Create Campaign'}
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
              <h2 className="mp-section-title">New Campaign</h2>
              <CampaignForm
                key="create-campaign"
                submitLabel="Create Campaign"
                onSubmit={handleCreateCampaign}
                onPreviewMatches={handlePreviewMatches}
                isPreviewLoading={isPreviewLoading}
                onCancel={() => {
                  setShowCreateForm(false);
                  setPreviewResult(null);
                }}
                isSubmitting={isSubmitting}
                serverError={formError}
              />

              {previewError && (
                <div className="mp-alert mp-alert--error" role="alert">
                  {previewError}
                </div>
              )}

              {previewResult && (
                <div className="mp-subcard">
                  <h3 className="mp-section-title">
                    Matching Audience Preview ({previewResult.pagination?.total ?? previewResult.items?.length ?? 0})
                  </h3>
                  {(previewResult.items || []).length === 0 ? (
                    <p className="mp-empty-state">
                      No active companies match those targeting criteria.
                    </p>
                  ) : (
                    <div className="mp-table-wrap">
                      <table className="mp-table">
                        <thead>
                          <tr>
                            <th>Company</th>
                            <th>Industry</th>
                            <th>Location</th>
                            <th>Size</th>
                            <th>Intent Score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewResult.items.map((company) => (
                            <tr key={company._id}>
                              <td>{company.name}</td>
                              <td>{company.industry || '—'}</td>
                              <td>{company.location || '—'}</td>
                              <td>{company.companySize || '—'}</td>
                              <td>
                                {company.intentScore ?? 0} / 100 ·{' '}
                                <StatusBadge
                                  status={
                                    company.intentClassification || 'Low Intent'
                                  }
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <form className="mp-filter-bar" onSubmit={handleFilterSubmit}>
            <input
              type="text"
              className="mp-input"
              placeholder="Search campaign name..."
              aria-label="Search campaigns"
              value={filters.search}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, search: e.target.value }))
              }
            />
            <input
              type="text"
              className="mp-input"
              placeholder="Filter target industry..."
              aria-label="Filter by target industry"
              value={filters.targetIndustry}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  targetIndustry: e.target.value,
                }))
              }
            />
            <select
              className="mp-input"
              aria-label="Filter by status"
              value={filters.status}
              onChange={(e) => handleDropdownChange('status', e.target.value)}
            >
              <option value="">All Statuses</option>
              {CAMPAIGN_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <select
              className="mp-input"
              aria-label="Sort campaigns by"
              value={filters.sortBy}
              onChange={(e) => handleDropdownChange('sortBy', e.target.value)}
            >
              <option value="createdAt">Newest First</option>
              <option value="name">Name</option>
              <option value="status">Status</option>
              <option value="minimumIntentScore">Minimum Intent Score</option>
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
              Loading campaigns...
            </p>
          ) : campaigns.length === 0 ? (
            <p className="mp-empty-state">
              No campaigns match your current filters or permissions.
            </p>
          ) : (
            <div className="mp-table-wrap">
              <table className="mp-table">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Status</th>
                    <th>Target Criteria</th>
                    <th>Min Intent</th>
                    <th>Associated Companies</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((campaign) => (
                    <tr key={campaign._id}>
                      <td>
                        <Link
                          to={`/campaigns/${campaign._id}`}
                          className="mp-link"
                        >
                          {campaign.name}
                        </Link>
                      </td>
                      <td>
                        <StatusBadge status={campaign.status || 'Draft'} />
                      </td>
                      <td>
                        {[
                          campaign.targetIndustry,
                          campaign.targetLocation,
                          campaign.targetCompanySize,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'All active companies'}
                      </td>
                      <td>
                        {campaign.minimumIntentScore !== undefined &&
                        campaign.minimumIntentScore !== null
                          ? `>= ${campaign.minimumIntentScore}`
                          : 'Any'}
                      </td>
                      <td>{campaign.associatedCompaniesCount ?? 0}</td>
                      <td>
                        <Link
                          to={`/campaigns/${campaign._id}`}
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

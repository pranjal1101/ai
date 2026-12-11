import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import StatusBadge from '../../components/common/StatusBadge';
import CampaignForm from '../../components/forms/CampaignForm';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';
import {
  associateCampaignCompanies,
  fetchCampaignById,
  fetchCampaignMatchingCompanies,
  removeCampaignCompany,
  updateCampaign,
  updateCampaignStatus,
} from '../../services/campaignService';
import {
  buildCampaignMatchingQuery,
  CAMPAIGN_STATUSES,
  extractApiErrorMessage,
  formatCurrencyUsd,
} from '../../utils/crmHelpers';

export default function CampaignDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';

  const [campaign, setCampaign] = useState(null);
  const [associatedCompanies, setAssociatedCompanies] = useState([]);
  const [performance, setPerformance] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [targetFilters, setTargetFilters] = useState({
    targetIndustry: '',
    targetLocation: '',
    targetCompanySize: '',
    minimumIntentScore: '',
  });
  const [matchingCompanies, setMatchingCompanies] = useState([]);
  const [matchingLoading, setMatchingLoading] = useState(true);
  const [matchingError, setMatchingError] = useState('');
  const [selectedCompanyIds, setSelectedCompanyIds] = useState([]);

  const loadMatchingCompanies = useCallback(
    async (criteriaOverride) => {
      setMatchingLoading(true);
      setMatchingError('');
      try {
        const params = criteriaOverride
          ? buildCampaignMatchingQuery(criteriaOverride)
          : {};
        const res = await fetchCampaignMatchingCompanies(id, params);
        setMatchingCompanies(res.data?.items || []);
        setSelectedCompanyIds([]);
      } catch (error) {
        setMatchingError(
          extractApiErrorMessage(error, 'Failed to load matching companies.')
        );
      } finally {
        setMatchingLoading(false);
      }
    },
    [id]
  );

  const loadCampaignDetail = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [detailRes, matchRes] = await Promise.all([
        fetchCampaignById(id),
        fetchCampaignMatchingCompanies(id),
      ]);
      const loadedCampaign = detailRes.data?.campaign || null;
      setCampaign(loadedCampaign);
      setAssociatedCompanies(detailRes.data?.associatedCompanies || []);
      setPerformance(detailRes.data?.performance || null);
      if (loadedCampaign) {
        setTargetFilters({
          targetIndustry: loadedCampaign.targetIndustry || '',
          targetLocation: loadedCampaign.targetLocation || '',
          targetCompanySize: loadedCampaign.targetCompanySize || '',
          minimumIntentScore:
            loadedCampaign.minimumIntentScore !== undefined &&
            loadedCampaign.minimumIntentScore !== null
              ? String(loadedCampaign.minimumIntentScore)
              : '',
        });
      }
      setMatchingCompanies(matchRes.data?.items || []);
      setSelectedCompanyIds([]);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to load campaign details.')
      );
    } finally {
      setIsLoading(false);
      setMatchingLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchCampaignById(id), fetchCampaignMatchingCompanies(id)])
      .then(([detailRes, matchRes]) => {
        if (cancelled) return;
        const loadedCampaign = detailRes.data?.campaign || null;
        setCampaign(loadedCampaign);
        setAssociatedCompanies(detailRes.data?.associatedCompanies || []);
        setPerformance(detailRes.data?.performance || null);
        if (loadedCampaign) {
          setTargetFilters({
            targetIndustry: loadedCampaign.targetIndustry || '',
            targetLocation: loadedCampaign.targetLocation || '',
            targetCompanySize: loadedCampaign.targetCompanySize || '',
            minimumIntentScore:
              loadedCampaign.minimumIntentScore !== undefined &&
              loadedCampaign.minimumIntentScore !== null
                ? String(loadedCampaign.minimumIntentScore)
                : '',
          });
        }
        setMatchingCompanies(matchRes.data?.items || []);
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(
          extractApiErrorMessage(error, 'Failed to load campaign details.')
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
          setMatchingLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleUpdateCampaign(payload) {
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await updateCampaign(id, payload);
      setCampaign(res.data?.campaign || null);
      setIsEditing(false);
      setFeedbackMessage('Campaign updated successfully.');
      await loadCampaignDetail();
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to update campaign.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStatusChange(nextStatus) {
    if (!nextStatus || nextStatus === campaign?.status) {
      return;
    }
    setIsSubmitting(true);
    setErrorMessage('');
    setFeedbackMessage('');
    try {
      const res = await updateCampaignStatus(id, nextStatus);
      setCampaign(res.data?.campaign || null);
      setFeedbackMessage(`Campaign status updated to "${nextStatus}".`);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to update campaign status.')
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleToggleCompany(companyId) {
    setSelectedCompanyIds((prev) =>
      prev.includes(companyId)
        ? prev.filter((item) => item !== companyId)
        : [...prev, companyId]
    );
  }

  async function handleAssociateSelected() {
    if (selectedCompanyIds.length === 0) {
      return;
    }
    setIsSubmitting(true);
    setMatchingError('');
    setFeedbackMessage('');
    try {
      const res = await associateCampaignCompanies(id, selectedCompanyIds);
      setAssociatedCompanies(res.data?.associatedCompanies || []);
      setPerformance(res.data?.performance || null);
      setFeedbackMessage(
        `Associated ${res.data?.addedCount || selectedCompanyIds.length} compan${
          selectedCompanyIds.length === 1 ? 'y' : 'ies'
        } with campaign.`
      );
      await loadMatchingCompanies(targetFilters);
    } catch (error) {
      setMatchingError(
        extractApiErrorMessage(
          error,
          'Failed to associate selected companies.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRemoveAssociation(companyId) {
    setIsSubmitting(true);
    setErrorMessage('');
    setFeedbackMessage('');
    try {
      const res = await removeCampaignCompany(id, companyId);
      setAssociatedCompanies(res.data?.associatedCompanies || []);
      setPerformance(res.data?.performance || null);
      setFeedbackMessage('Company removed from campaign.');
      await loadMatchingCompanies(targetFilters);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to remove company association.')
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
          <Link to="/campaigns" className="mp-link">
            ← Back to Campaigns
          </Link>
        </div>

        {isLoading ? (
          <section className="mp-card" role="status">
            <p className="mp-lead">Loading campaign details...</p>
          </section>
        ) : errorMessage && !campaign ? (
          <section className="mp-card">
            <div className="mp-alert mp-alert--error" role="alert">
              {errorMessage}
            </div>
          </section>
        ) : campaign ? (
          <>
            <section className="mp-card">
              <div className="mp-section-header">
                <div>
                  <h1 className="mp-heading">{campaign.name}</h1>
                  <div className="mp-action-row mp-action-row--flush">
                    <StatusBadge status={campaign.status || 'Draft'} />
                    <span className="mp-meta-val">
                      Owner: {campaign.createdBy?.name || 'Marketing Manager'}
                    </span>
                  </div>
                </div>
                <div className="mp-action-row mp-action-row--flush">
                  <select
                    aria-label="Change campaign status"
                    className="mp-input"
                    value={campaign.status || 'Draft'}
                    disabled={isSubmitting}
                    onChange={(e) => handleStatusChange(e.target.value)}
                  >
                    {CAMPAIGN_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="mp-btn"
                    onClick={() => {
                      setFormError('');
                      setIsEditing((prev) => !prev);
                    }}
                  >
                    {isEditing ? 'Cancel Edit' : 'Edit Campaign'}
                  </button>
                </div>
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
                  <CampaignForm
                    key={campaign._id}
                    initialValues={campaign}
                    submitLabel="Save Changes"
                    onSubmit={handleUpdateCampaign}
                    onCancel={() => setIsEditing(false)}
                    isSubmitting={isSubmitting}
                    serverError={formError}
                  />
                </div>
              ) : (
                <>
                  {campaign.description && (
                    <p className="mp-lead">{campaign.description}</p>
                  )}
                  <div className="mp-meta-grid">
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Target Industry</div>
                      <div className="mp-meta-val">
                        {campaign.targetIndustry || 'Any'}
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Target Location</div>
                      <div className="mp-meta-val">
                        {campaign.targetLocation || 'Any'}
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Target Company Size</div>
                      <div className="mp-meta-val">
                        {campaign.targetCompanySize || 'Any'}
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Minimum Intent Score</div>
                      <div className="mp-meta-val">
                        {campaign.minimumIntentScore !== undefined &&
                        campaign.minimumIntentScore !== null
                          ? `${campaign.minimumIntentScore} / 100`
                          : 'Any'}
                      </div>
                    </div>
                    <div className="mp-meta-item">
                      <div className="mp-meta-key">Schedule Window</div>
                      <div className="mp-meta-val">
                        {campaign.startDate || campaign.endDate
                          ? `${
                              campaign.startDate
                                ? new Date(campaign.startDate).toLocaleDateString()
                                : 'Open'
                            } – ${
                              campaign.endDate
                                ? new Date(campaign.endDate).toLocaleDateString()
                                : 'Open'
                            }`
                          : 'No fixed dates'}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </section>

            <section className="mp-card">
              <div className="mp-section-header">
                <h2 className="mp-section-title">Campaign Performance</h2>
                <button
                  type="button"
                  className="mp-btn mp-btn--compact"
                  disabled={isLoading}
                  onClick={loadCampaignDetail}
                >
                  Refresh Metrics
                </button>
              </div>
              {performance ? (
                <div className="mp-kpi-grid">
                  <div className="mp-kpi-card">
                    <span className="mp-kpi-label">Targeted Companies</span>
                    <span className="mp-kpi-value">
                      {performance.totalTargetedCompanies}
                    </span>
                  </div>
                  <div className="mp-kpi-card">
                    <span className="mp-kpi-label">Contacts Targeted</span>
                    <span className="mp-kpi-value">
                      {performance.totalContactsTargeted}
                    </span>
                  </div>
                  <div className="mp-kpi-card">
                    <span className="mp-kpi-label">Enquiries</span>
                    <span className="mp-kpi-value">
                      {performance.enquiriesCount}
                    </span>
                  </div>
                  <div className="mp-kpi-card">
                    <span className="mp-kpi-label">Converted Leads</span>
                    <span className="mp-kpi-value">
                      {performance.convertedLeadsCount}
                    </span>
                  </div>
                  <div className="mp-kpi-card">
                    <span className="mp-kpi-label">Conversion Rate</span>
                    <span className="mp-kpi-value">
                      {performance.conversionRate}%
                    </span>
                  </div>
                  <div className="mp-kpi-card">
                    <span className="mp-kpi-label">Open Revenue Pipeline</span>
                    <span className="mp-kpi-value">
                      {formatCurrencyUsd(performance.openRevenuePipeline)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="mp-empty-state">
                  No campaign performance data available yet.
                </p>
              )}
            </section>

            <section className="mp-card">
              <div className="mp-section-header">
                <div>
                  <h2 className="mp-section-title">
                    Target Audience &amp; Matching Companies
                  </h2>
                  <p className="mp-lead">
                    Filter active companies dynamically on the backend and associate accounts with this campaign.
                  </p>
                </div>
                <button
                  type="button"
                  className="mp-btn mp-btn--primary mp-btn--compact"
                  disabled={isSubmitting || selectedCompanyIds.length === 0}
                  onClick={handleAssociateSelected}
                >
                  Associate Selected ({selectedCompanyIds.length})
                </button>
              </div>

              <form
                className="mp-filter-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  loadMatchingCompanies(targetFilters);
                }}
              >
                <input
                  type="text"
                  className="mp-input"
                  placeholder="Industry..."
                  aria-label="Filter matching industry"
                  value={targetFilters.targetIndustry}
                  onChange={(e) =>
                    setTargetFilters((prev) => ({
                      ...prev,
                      targetIndustry: e.target.value,
                    }))
                  }
                />
                <input
                  type="text"
                  className="mp-input"
                  placeholder="Location..."
                  aria-label="Filter matching location"
                  value={targetFilters.targetLocation}
                  onChange={(e) =>
                    setTargetFilters((prev) => ({
                      ...prev,
                      targetLocation: e.target.value,
                    }))
                  }
                />
                <input
                  type="text"
                  className="mp-input"
                  placeholder="Company Size..."
                  aria-label="Filter matching company size"
                  value={targetFilters.targetCompanySize}
                  onChange={(e) =>
                    setTargetFilters((prev) => ({
                      ...prev,
                      targetCompanySize: e.target.value,
                    }))
                  }
                />
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="mp-input"
                  placeholder="Min Intent Score"
                  aria-label="Filter matching minimum intent score"
                  value={targetFilters.minimumIntentScore}
                  onChange={(e) =>
                    setTargetFilters((prev) => ({
                      ...prev,
                      minimumIntentScore: e.target.value,
                    }))
                  }
                />
                <button type="submit" className="mp-btn">
                  Find Matches
                </button>
              </form>

              {matchingError && (
                <div className="mp-alert mp-alert--error" role="alert">
                  {matchingError}
                </div>
              )}

              {matchingLoading ? (
                <p className="mp-empty-state" role="status">
                  Evaluating matching companies...
                </p>
              ) : matchingCompanies.length === 0 ? (
                <p className="mp-empty-state">
                  No active companies match the selected targeting criteria.
                </p>
              ) : (
                <div className="mp-table-wrap">
                  <table className="mp-table">
                    <thead>
                      <tr>
                        <th className="mp-checkbox-cell">Select</th>
                        <th>Company</th>
                        <th>Industry</th>
                        <th>Location</th>
                        <th>Size</th>
                        <th>Intent</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matchingCompanies.map((company) => (
                        <tr key={company._id}>
                          <td className="mp-checkbox-cell">
                            <input
                              type="checkbox"
                              aria-label={`Select ${company.name}`}
                              disabled={company.isAssociated || isSubmitting}
                              checked={
                                company.isAssociated ||
                                selectedCompanyIds.includes(company._id)
                              }
                              onChange={() => handleToggleCompany(company._id)}
                            />
                          </td>
                          <td>
                            {isAdmin ? (
                              <Link
                                to={`/companies/${company._id}`}
                                className="mp-link"
                              >
                                {company.name}
                              </Link>
                            ) : (
                              company.name
                            )}
                          </td>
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
                          <td>
                            {company.isAssociated
                              ? 'Already Associated'
                              : 'Available'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="mp-card">
              <div className="mp-section-header">
                <h2 className="mp-section-title">
                  Associated Companies ({associatedCompanies.length})
                </h2>
              </div>
              {associatedCompanies.length === 0 ? (
                <p className="mp-empty-state">
                  No companies have been associated with this campaign yet.
                </p>
              ) : (
                <div className="mp-table-wrap">
                  <table className="mp-table">
                    <thead>
                      <tr>
                        <th>Company</th>
                        <th>Industry</th>
                        <th>Location</th>
                        <th>Intent Score</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {associatedCompanies.map(({ associationId, company }) => (
                        <tr key={associationId}>
                          <td>
                            {isAdmin ? (
                              <Link
                                to={`/companies/${company._id}`}
                                className="mp-link"
                              >
                                {company.name}
                              </Link>
                            ) : (
                              company.name
                            )}
                          </td>
                          <td>{company.industry || '—'}</td>
                          <td>{company.location || '—'}</td>
                          <td>
                            {company.intentScore ?? 0} / 100 ·{' '}
                            <StatusBadge
                              status={
                                company.intentClassification || 'Low Intent'
                              }
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="mp-btn mp-btn--compact mp-btn--danger"
                              disabled={isSubmitting}
                              onClick={() =>
                                handleRemoveAssociation(company._id)
                              }
                            >
                              Remove
                            </button>
                          </td>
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

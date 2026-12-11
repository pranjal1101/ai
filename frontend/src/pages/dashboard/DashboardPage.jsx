import { useCallback, useEffect, useState } from 'react';
import DashboardCharts from '../../components/charts/DashboardCharts';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';
import { fetchDashboardAnalytics } from '../../services/analyticsService';
import {
  extractApiErrorMessage,
  formatCurrencyUsd,
  normalizeDashboardAnalytics,
} from '../../utils/crmHelpers';

export default function DashboardPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(() => normalizeDashboardAnalytics());
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await fetchDashboardAnalytics();
      setAnalytics(normalizeDashboardAnalytics(res.data));
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to load dashboard analytics.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchDashboardAnalytics()
      .then((res) => {
        if (cancelled) return;
        setAnalytics(normalizeDashboardAnalytics(res.data));
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(
          extractApiErrorMessage(error, 'Failed to load dashboard analytics.')
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const canLinkCompanies = ['Admin', 'Sales Representative'].includes(user?.role);
  const canLinkCampaigns = ['Admin', 'Marketing Manager'].includes(user?.role);
  const { summary, charts, scope } = analytics;

  const kpiCards = [
    { label: 'Total Companies', value: summary.totalCompanies },
    { label: 'Total Contacts', value: summary.totalContacts },
    { label: 'Total Leads', value: summary.totalLeads },
    { label: 'High-Intent Companies', value: summary.highIntentCompanies },
    { label: 'Active Campaigns', value: summary.activeCampaigns },
    { label: 'Converted Leads', value: summary.convertedLeads },
    { label: 'Conversion Rate', value: `${summary.conversionRate}%` },
    {
      label: 'Revenue Pipeline',
      value: formatCurrencyUsd(summary.revenuePipeline),
    },
  ];

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card">
          <div className="mp-section-header">
            <div>
              <h1 className="mp-heading">Analytics Dashboard</h1>
              <p className="mp-lead">
                Live pipeline, account-intent, and campaign metrics scoped to your{' '}
                <strong>{user?.role}</strong> permissions.
              </p>
            </div>
            <button
              type="button"
              className="mp-btn mp-btn--compact"
              disabled={isLoading}
              onClick={loadAnalytics}
            >
              {isLoading ? 'Refreshing...' : 'Refresh Dashboard'}
            </button>
          </div>

          {scope.isUnmappedManager && (
            <div className="mp-alert mp-alert--error" role="status">
              Your Sales Manager account currently has no assigned team scope, so analytics fail closed with empty results.
            </div>
          )}

          {isLoading ? (
            <p className="mp-empty-state" role="status">
              Loading dashboard analytics...
            </p>
          ) : errorMessage ? (
            <div className="mp-alert mp-alert--error" role="alert">
              {errorMessage}
            </div>
          ) : (
            <div className="mp-kpi-grid">
              {kpiCards.map((card) => (
                <div key={card.label} className="mp-kpi-card">
                  <span className="mp-kpi-label">{card.label}</span>
                  <span className="mp-kpi-value">{card.value}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {!isLoading && !errorMessage && (
          <DashboardCharts
            charts={charts}
            scope={scope}
            canLinkCompanies={canLinkCompanies}
            canLinkCampaigns={canLinkCampaigns}
          />
        )}
      </main>
    </div>
  );
}

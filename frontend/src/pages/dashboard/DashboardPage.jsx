import { useCallback, useEffect, useState } from 'react';
import { Activity, Building2, Contact, TrendingUp, Users, Wallet } from 'lucide-react';
import DashboardCharts from '../../components/charts/DashboardCharts';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';
import { fetchDashboardAnalytics } from '../../services/analyticsService';
import {
  extractApiErrorMessage,
  formatCurrencyInr,
  normalizeDashboardAnalytics,
} from '../../utils/crmHelpers';

const icons = [Building2, Contact, Users, TrendingUp, Activity, Users, TrendingUp, Wallet];

export default function DashboardPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(() => normalizeDashboardAnalytics());
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadAnalytics = useCallback(async (force = false) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await fetchDashboardAnalytics({ force });
      setAnalytics(normalizeDashboardAnalytics(res.data));
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to load dashboard analytics.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchDashboardAnalytics()
      .then((res) => { if (!cancelled) setAnalytics(normalizeDashboardAnalytics(res.data)); })
      .catch((error) => { if (!cancelled) setErrorMessage(extractApiErrorMessage(error, 'Failed to load dashboard analytics.')); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const canLinkCompanies = ['Admin', 'Sales Representative'].includes(user?.role);
  const canLinkCampaigns = ['Admin', 'Marketing Manager'].includes(user?.role);
  const { summary, charts, scope } = analytics;
  const cards = [
    ['Total companies', summary.totalCompanies],
    ['Total contacts', summary.totalContacts],
    ['Total leads', summary.totalLeads],
    ['High-intent accounts', summary.highIntentCompanies],
    ['Active campaigns', summary.activeCampaigns],
    ['Converted leads', summary.convertedLeads],
    ['Conversion rate', `${summary.conversionRate}%`],
    ['Revenue pipeline', formatCurrencyInr(summary.revenuePipeline)],
  ];

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <div className="mp-page-heading">
          <div>
            <span className="mp-eyebrow">WORKSPACE OVERVIEW</span>
            <h1 className="mp-heading">Good to see you, {user?.name?.split(' ')[0] || 'there'}</h1>
            <p className="mp-lead">Here’s what’s happening across your accounts and sales pipeline.</p>
          </div>
          <button type="button" className="mp-btn mp-btn--primary mp-refresh-button" disabled={isLoading} onClick={() => loadAnalytics(true)}>
            {isLoading ? 'Updating…' : 'Refresh data'}
          </button>
        </div>

        {scope.isUnmappedManager && <div className="mp-alert mp-alert--warning" role="status">Your Sales Manager account has no assigned team scope yet. Analytics are safely limited until a team is assigned.</div>}

        {errorMessage && <div className="mp-alert mp-alert--error" role="alert">{errorMessage}</div>}

        <section className="mp-kpi-grid mp-kpi-grid--dashboard" aria-label="Business summary">
          {cards.map(([label, value], index) => {
            const Icon = icons[index];
            return <article key={label} className="mp-kpi-card">
              <div className="mp-kpi-top"><span className="mp-kpi-label">{label}</span><span className="mp-kpi-icon"><Icon size={17} /></span></div>
              <span className="mp-kpi-value">{isLoading && !analytics ? '—' : value}</span>
            </article>;
          })}
        </section>

        {isLoading && <div className="mp-loading-note"><span className="mp-loading-dot" /> Updating workspace metrics…</div>}

        {!isLoading && !errorMessage && <DashboardCharts charts={charts} scope={scope} canLinkCompanies={canLinkCompanies} canLinkCampaigns={canLinkCampaigns} />}
      </main>
    </div>
  );
}

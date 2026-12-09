import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { API_BASE_URL } from '../services/api';
import { fetchBackendHealth } from '../services/healthService';

function formatErrorMessage(error) {
  if (error.isInvalidHealthPayload) {
    return error.message;
  }
  if (error.code === 'ECONNABORTED') {
    return 'Request timed out while waiting for the backend server.';
  }
  if (!error.response) {
    return `Unable to reach the backend server at ${API_BASE_URL}. Confirm the Express server is running and CORS allows this origin.`;
  }
  const serverMessage = error.response.data?.message;
  return serverMessage
    ? `Backend returned HTTP ${error.response.status}: ${serverMessage}`
    : `Backend returned HTTP ${error.response.status}.`;
}

export default function HomePage() {
  const [status, setStatus] = useState('loading');
  const [healthPayload, setHealthPayload] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [lastChecked, setLastChecked] = useState('');

  useEffect(() => {
    let cancelled = false;

    fetchBackendHealth()
      .then((payload) => {
        if (cancelled) return;
        setHealthPayload(payload);
        setErrorMessage('');
        setStatus('connected');
        setLastChecked(new Date().toLocaleTimeString());
      })
      .catch((error) => {
        if (cancelled) return;
        setHealthPayload(null);
        setErrorMessage(formatErrorMessage(error));
        setStatus('disconnected');
        setLastChecked(new Date().toLocaleTimeString());
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRetry() {
    setStatus('loading');
    setErrorMessage('');

    try {
      const payload = await fetchBackendHealth();
      setHealthPayload(payload);
      setStatus('connected');
    } catch (error) {
      setHealthPayload(null);
      setErrorMessage(formatErrorMessage(error));
      setStatus('disconnected');
    } finally {
      setLastChecked(new Date().toLocaleTimeString());
    }
  }

  const statusMeta = {
    loading: {
      rowClass: 'mp-status-row--loading',
      label: 'Checking backend connection',
      detail: `Requesting GET ${API_BASE_URL}/health...`,
      Icon: Loader2,
    },
    connected: {
      rowClass: 'mp-status-row--connected',
      label: 'Connected',
      detail:
        healthPayload?.message || 'MarketPulse backend responded successfully.',
      Icon: CheckCircle2,
    },
    disconnected: {
      rowClass: 'mp-status-row--disconnected',
      label: 'Disconnected',
      detail: errorMessage,
      Icon: XCircle,
    },
  }[status];

  const StatusIcon = statusMeta.Icon;

  return (
    <div className="mp-shell">
      <header className="mp-header">
        <div className="mp-header-inner">
          <div className="mp-brand">
            <div className="mp-brand-mark" aria-hidden="true">
              MP
            </div>
            <div>
              <p className="mp-brand-title">MarketPulse</p>
              <p className="mp-brand-subtitle">
                CRM &amp; Account-Intelligence Platform
              </p>
            </div>
          </div>
          <span className="mp-env-pill">M1 Development Setup</span>
        </div>
      </header>

      <main className="mp-main">
        <section className="mp-card" aria-labelledby="platform-overview-title">
          <h1 id="platform-overview-title" className="mp-heading">
            MarketPulse Development Environment
          </h1>
          <p className="mp-lead">
            MarketPulse is a CRM and account-intelligence platform designed to
            manage companies, contacts, leads, website activities, buying intent
            scores, marketing campaigns, analytics, tasks, and notifications.
          </p>
        </section>

        <section className="mp-card" aria-labelledby="backend-status-title">
          <div className="mp-section-header">
            <h2 id="backend-status-title" className="mp-section-title">
              Backend Connectivity
            </h2>
            <button
              type="button"
              className="mp-btn"
              onClick={handleRetry}
              disabled={status === 'loading'}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {status === 'loading' ? 'Checking...' : 'Check Connection'}
            </button>
          </div>

          <div
            className={`mp-status-row ${statusMeta.rowClass}`}
            role="status"
            aria-live="polite"
          >
            <div className="mp-status-identity">
              <StatusIcon size={20} aria-hidden="true" />
              <div>
                <p className="mp-status-label">{statusMeta.label}</p>
                <p className="mp-status-detail">{statusMeta.detail}</p>
              </div>
            </div>
          </div>

          <div className="mp-meta-grid">
            <div className="mp-meta-item">
              <div className="mp-meta-key">API Base URL</div>
              <div className="mp-meta-val mp-mono">{API_BASE_URL}</div>
            </div>
            <div className="mp-meta-item">
              <div className="mp-meta-key">Health Endpoint</div>
              <div className="mp-meta-val mp-mono">GET /api/health</div>
            </div>
            <div className="mp-meta-item">
              <div className="mp-meta-key">Service Health</div>
              <div className="mp-meta-val">
                {status === 'connected'
                  ? healthPayload?.data?.status || 'healthy'
                  : status === 'loading'
                    ? 'Pending...'
                    : 'Unavailable'}
              </div>
            </div>
            <div className="mp-meta-item">
              <div className="mp-meta-key">Last Checked</div>
              <div className="mp-meta-val">{lastChecked || 'Pending...'}</div>
            </div>
          </div>

          {healthPayload && (
            <pre className="mp-code-block" aria-label="Backend health response">
              {JSON.stringify(healthPayload, null, 2)}
            </pre>
          )}
        </section>
      </main>
    </div>
  );
}

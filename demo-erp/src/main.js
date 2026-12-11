import './styles.css';
import { createActivityTracker } from './tracker.js';

const PAGES = {
  home: { route: '/', eventType: 'homepage_visit', label: 'Home' },
  products: {
    route: '/products',
    eventType: 'product_page_visit',
    label: 'Products',
  },
  pricing: {
    route: '/pricing',
    eventType: 'pricing_page_visit',
    label: 'Pricing',
  },
  brochure: { route: '/brochure', eventType: null, label: 'Brochure' },
  contact: { route: '/contact', eventType: null, label: 'Contact' },
};

const state = {
  currentPage: 'home',
  companies: [],
  companyLoadError: '',
  tokenStatusMessage: '',
  contactStatus: null,
  brochureMessage: '',
  activityLogs: [],
};

const tracker = createActivityTracker({
  onEventResult(entry) {
    state.activityLogs = [entry, ...state.activityLogs].slice(0, 8);
    renderTrackingLog();
  },
});

function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getPageKeyFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return Object.hasOwn(PAGES, hash) ? hash : 'home';
}

function downloadBrochureFile() {
  const content = [
    'ApexERP Cloud — Enterprise Suite Brochure (Demonstration Copy)',
    '===============================================================',
    '',
    'Modules Included:',
    '- Multi-Entity Financials & GST/Tax Ledger',
    '- Supply Chain, Procurement & Warehouse Automation',
    '- Manufacturing Shop-Floor & BOM Planning',
    '- Real-Time Executive Operations Analytics',
    '',
    'This demonstration document was downloaded from the MarketPulse M5 Demo ERP Website.',
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ApexERP-Enterprise-Brochure.txt';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function renderTrackingLog() {
  const listEl = document.getElementById('erp-activity-log');
  if (!listEl) {
    return;
  }

  if (state.activityLogs.length === 0) {
    listEl.innerHTML =
      '<li>No tracking dispatches logged yet in this session view.</li>';
    return;
  }

  listEl.innerHTML = state.activityLogs
    .map((item) => {
      const status = item.tracked
        ? item.duplicate
          ? 'Duplicate ignored (200)'
          : `Tracked (${item.status || 201})`
        : `Skipped/Offline (${item.reason}): ${item.message}`;
      return `<li><strong>${escapeHtml(item.eventType)}</strong> — ${escapeHtml(status)}</li>`;
    })
    .join('');
}

function renderCurrentPageBody() {
  switch (state.currentPage) {
    case 'products':
      return `
        <section class="erp-card">
          <h1 class="erp-title">ApexERP Manufacturing &amp; Commerce Suite</h1>
          <p class="erp-subtitle">
            Unified ERP workflows covering inventory control, multi-warehouse procurement, and automated accounting.
          </p>
          <div class="erp-grid">
            <div class="erp-subcard">
              <h3>Inventory &amp; MRP</h3>
              <p>Real-time batch tracking, reorder thresholds, and supplier lead-time forecasts.</p>
            </div>
            <div class="erp-subcard">
              <h3>Finance &amp; Compliance</h3>
              <p>Automated invoicing, audit-ready ledgers, and multi-currency consolidation.</p>
            </div>
            <div class="erp-subcard">
              <h3>Order Fulfillment</h3>
              <p>Unified B2B quotes, dispatch scheduling, and warehouse barcode verification.</p>
            </div>
          </div>
        </section>
      `;

    case 'pricing':
      return `
        <section class="erp-card">
          <h1 class="erp-title">Transparent Enterprise Pricing</h1>
          <p class="erp-subtitle">
            Modular deployment tiers tailored for growing mid-market and multi-location enterprises.
          </p>
          <div class="erp-grid">
            <div class="erp-subcard">
              <h3>Growth</h3>
              <p><strong>$490 / month</strong></p>
              <p>Up to 25 users, core finance &amp; inventory, standard email support.</p>
            </div>
            <div class="erp-subcard">
              <h3>Business</h3>
              <p><strong>$1,250 / month</strong></p>
              <p>Up to 100 users, multi-warehouse MRP, procurement automation.</p>
            </div>
            <div class="erp-subcard">
              <h3>Enterprise</h3>
              <p><strong>Custom Quote</strong></p>
              <p>Unlimited entities, dedicated SLA, custom ERP connectors.</p>
            </div>
          </div>
        </section>
      `;

    case 'brochure':
      return `
        <section class="erp-card">
          <h1 class="erp-title">Product Architecture &amp; ROI Brochure</h1>
          <p class="erp-subtitle">
            Download the ApexERP technical specification and implementation checklist.
          </p>
          ${
            state.brochureMessage
              ? `<div class="erp-notice erp-notice-success">${escapeHtml(state.brochureMessage)}</div>`
              : ''
          }
          <p>
            The brochure downloads locally even if the analytics API is temporarily offline.
          </p>
          <button id="erp-download-brochure" type="button" class="erp-btn erp-btn-primary">
            Download ApexERP Enterprise Brochure (.txt)
          </button>
        </section>
      `;

    case 'contact':
      return `
        <section class="erp-card">
          <h1 class="erp-title">Request an Enterprise Consultation</h1>
          <p class="erp-subtitle">
            Share your operational goals and our solution architects will prepare a tailored walkthrough.
          </p>
          ${
            state.contactStatus
              ? `<div class="erp-notice ${
                  state.contactStatus.ok
                    ? 'erp-notice-success'
                    : 'erp-notice-error'
                }">${escapeHtml(state.contactStatus.message)}</div>`
              : ''
          }
          <form id="erp-contact-form" class="erp-form">
            <div class="erp-field">
              <label for="contact-name">Full Name *</label>
              <input id="contact-name" name="contactName" class="erp-input" required placeholder="e.g. Rohan Kulkarni" />
            </div>
            <div class="erp-field">
              <label for="contact-email">Work Email *</label>
              <input id="contact-email" name="workEmail" type="email" class="erp-input" required placeholder="rohan@company.example" />
            </div>
            <div class="erp-field">
              <label for="contact-topic">Primary Module Interest</label>
              <select id="contact-topic" name="inquiryTopic" class="erp-input">
                <option value="Enterprise ERP Rollout">Enterprise ERP Rollout</option>
                <option value="Inventory & Manufacturing">Inventory &amp; Manufacturing</option>
                <option value="Finance & Compliance">Finance &amp; Compliance</option>
              </select>
            </div>
            <div class="erp-field">
              <label for="contact-notes">Project Scope *</label>
              <textarea id="contact-notes" name="projectNotes" rows="3" class="erp-input" required placeholder="Briefly describe team size and target timeline"></textarea>
            </div>
            <div>
              <button type="submit" class="erp-btn erp-btn-primary">Submit Inquiry</button>
            </div>
          </form>
        </section>
      `;

    case 'home':
    default:
      return `
        <section class="erp-card">
          <h1 class="erp-title">Modern Cloud ERP for High-Velocity Teams</h1>
          <p class="erp-subtitle">
            ApexERP Cloud connects finance, inventory, procurement, and operations into a single source of truth.
          </p>
          <div style="display: flex; flex-wrap: wrap; gap: 0.75rem;">
            <a href="#/products" class="erp-btn erp-btn-primary">Explore ERP Modules</a>
            <a href="#/pricing" class="erp-btn">View Pricing Plans</a>
            <a href="#/brochure" class="erp-btn">Get Product Brochure</a>
          </div>
        </section>
      `;
  }
}

function render() {
  const { visitorId, sessionId } = tracker.ensureIdentifiers();
  const selected = tracker.getSelectedCompany();
  const appEl = document.getElementById('app');
  if (!appEl) {
    return;
  }

  const companyOptions = state.companies
    .map(
      (company) =>
        `<option value="${escapeHtml(company.demoKey)}" ${
          selected?.demoKey === company.demoKey ? 'selected' : ''
        }>${escapeHtml(company.name)} (${escapeHtml(company.industry)})</option>`
    )
    .join('');

  const navLinks = Object.entries(PAGES)
    .map(
      ([key, meta]) =>
        `<a href="#/${key === 'home' ? '' : key}" class="erp-nav-link ${
          state.currentPage === key ? 'active' : ''
        }">${escapeHtml(meta.label)}</a>`
    )
    .join('');

  appEl.innerHTML = `
    <div class="erp-shell">
      <div class="erp-demo-bar">
        <div class="erp-demo-controls">
          <label for="erp-company-select"><strong>Demo Company Context:</strong></label>
          <select id="erp-company-select" class="erp-demo-select">
            <option value="">-- Select seeded demonstration company --</option>
            ${companyOptions}
          </select>
          <button id="erp-new-session-btn" type="button" class="erp-demo-btn">
            Simulate Returning Session
          </button>
        </div>
        <div class="erp-meta">
          Visitor: <code>${escapeHtml(visitorId)}</code> · Session: <code>${escapeHtml(sessionId)}</code>
        </div>
      </div>

      <header class="erp-header">
        <a href="#/" class="erp-brand">ApexERP Cloud (Demo Site)</a>
        <nav class="erp-nav" aria-label="ERP Website Navigation">
          ${navLinks}
        </nav>
      </header>

      <main class="erp-main">
        ${
          state.companyLoadError
            ? `<div class="erp-notice erp-notice-warn">
                Demo company directory could not be loaded (${escapeHtml(state.companyLoadError)}). Website browsing remains functional.
              </div>`
            : !selected
              ? `<div class="erp-notice erp-notice-warn">
                  No demonstration company is currently active. Select a seeded company above to obtain a server-issued token and record website events to MarketPulse.
                </div>`
              : `<div class="erp-notice erp-notice-success">
                  Active Demo Company Token: <strong>${escapeHtml(selected.companyName)}</strong> (server-issued opaque token active).
                </div>`
        }
        ${
          state.tokenStatusMessage
            ? `<div class="erp-notice erp-notice-error">${escapeHtml(state.tokenStatusMessage)}</div>`
            : ''
        }

        ${renderCurrentPageBody()}

        <section class="erp-card">
          <h2 style="margin: 0 0 0.5rem; font-size: 1.05rem;">Activity Tracker Dispatch Log (Non-Blocking)</h2>
          <ul id="erp-activity-log" class="erp-log-list"></ul>
        </section>
      </main>
    </div>
  `;

  bindEvents();
  renderTrackingLog();
}

async function trackActivePageVisit() {
  const pageConfig = PAGES[state.currentPage];
  if (!pageConfig?.eventType) {
    return;
  }

  await tracker.detectAndTrackRepeatedVisit();
  await tracker.trackPageVisit(pageConfig.eventType, pageConfig.route, {
    pageTitle: pageConfig.label,
  });
}

function bindEvents() {
  const selectEl = document.getElementById('erp-company-select');
  if (selectEl) {
    selectEl.addEventListener('change', async (event) => {
      state.tokenStatusMessage = '';
      const result = await tracker.selectDemoCompany(event.target.value);
      if (!result.ok) {
        state.tokenStatusMessage =
          result.error || 'Could not issue demonstration company token.';
      }
      render();
      if (result.ok && !result.cleared) {
        await trackActivePageVisit();
      }
    });
  }

  const newSessionBtn = document.getElementById('erp-new-session-btn');
  if (newSessionBtn) {
    newSessionBtn.addEventListener('click', async () => {
      tracker.startNewSession();
      render();
      await tracker.detectAndTrackRepeatedVisit();
      await trackActivePageVisit();
    });
  }

  const brochureBtn = document.getElementById('erp-download-brochure');
  if (brochureBtn) {
    brochureBtn.addEventListener('click', async () => {
      downloadBrochureFile();
      state.brochureMessage =
        'ApexERP-Enterprise-Brochure.txt downloaded successfully.';
      render();
      await tracker.trackEvent({
        eventType: 'brochure_download',
        page: '/brochure',
        eventMetadata: {
          asset: 'ApexERP-Enterprise-Brochure.txt',
          format: 'txt',
        },
      });
    });
  }

  const contactForm = document.getElementById('erp-contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const formData = new FormData(contactForm);
      const contactName = String(formData.get('contactName') || '').trim();
      const workEmail = String(formData.get('workEmail') || '').trim();
      const inquiryTopic = String(formData.get('inquiryTopic') || '').trim();
      const projectNotes = String(formData.get('projectNotes') || '').trim();

      if (!contactName || !workEmail || !projectNotes) {
        state.contactStatus = {
          ok: false,
          message: 'Please complete all required inquiry fields.',
        };
        render();
        return;
      }

      state.contactStatus = {
        ok: true,
        message: `Thank you, ${contactName}. Your inquiry has been received by ApexERP Cloud.`,
      };
      render();

      await tracker.trackEvent({
        eventType: 'contact_form_submission',
        page: '/contact',
        eventMetadata: {
          contactName,
          workEmail,
          inquiryTopic,
          notesLength: projectNotes.length,
        },
      });
    });
  }
}

async function handleRouteChange() {
  state.currentPage = getPageKeyFromHash();
  state.contactStatus = null;
  state.brochureMessage = '';
  render();
  await trackActivePageVisit();
}

async function bootstrap() {
  state.currentPage = getPageKeyFromHash();
  render();

  const companiesResult = await tracker.fetchDemoCompanies();
  if (companiesResult.ok) {
    state.companies = companiesResult.companies;
    state.companyLoadError = '';
  } else {
    state.companyLoadError = companiesResult.error;
  }

  render();
  await trackActivePageVisit();
}

window.addEventListener('hashchange', handleRouteChange);
bootstrap();

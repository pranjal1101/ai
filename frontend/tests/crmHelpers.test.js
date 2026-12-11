import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCampaignListQuery,
  buildCampaignMatchingQuery,
  buildCompanyListQuery,
  CAMPAIGN_STATUSES,
  extractApiErrorMessage,
  formatActivityEventLabel,
  formatActivityMetadataSummary,
  formatCurrencyUsd,
  formatIntentWindow,
  getAvailableLeadTransitions,
  getIntentTone,
  INTENT_CLASSIFICATIONS,
  normalizeDashboardAnalytics,
  requiresStatusChangeReason,
  validateCampaignForm,
  validateCompanyForm,
  validateContactForm,
  validateLeadForm,
  validateLeadStatusUpdate,
} from '../src/utils/crmHelpers.js';

describe('Frontend M4 CRM helpers and validators', () => {
  it('validates company, contact, and lead forms', () => {
    const companyErrs = validateCompanyForm({
      name: 'A',
      employeeCount: -2,
      annualRevenue: -10,
      status: 'BadStatus',
    });
    assert.ok(companyErrs.name);
    assert.ok(companyErrs.employeeCount);
    assert.ok(companyErrs.annualRevenue);
    assert.ok(companyErrs.status);
    assert.deepEqual(
      validateCompanyForm({ name: 'Acme Jewellery', status: 'Prospect' }),
      {}
    );

    const contactErrs = validateContactForm({
      firstName: '',
      lastName: '',
      email: 'bad',
      companyId: '',
    });
    assert.ok(contactErrs.firstName);
    assert.ok(contactErrs.lastName);
    assert.ok(contactErrs.email);
    assert.ok(contactErrs.companyId);
    assert.deepEqual(
      validateContactForm({
        firstName: 'Ava',
        lastName: 'Rao',
        email: 'ava@acme.com',
        companyId: '507f1f77bcf86cd799439011',
      }),
      {}
    );

    const leadErrs = validateLeadForm({
      title: 'A',
      companyId: '',
      estimatedValue: -5,
    });
    assert.ok(leadErrs.title);
    assert.ok(leadErrs.companyId);
    assert.ok(leadErrs.estimatedValue);
    assert.deepEqual(
      validateLeadForm({
        title: 'Enterprise Deal',
        companyId: '507f1f77bcf86cd799439011',
        estimatedValue: '15000',
      }),
      {}
    );
  });

  it('computes role-aware lead status transitions and enforces reopen reasons', () => {
    assert.deepEqual(getAvailableLeadTransitions('New', 'Sales Representative'), [
      'Contacted',
      'Qualified',
      'Lost',
    ]);
    assert.deepEqual(
      getAvailableLeadTransitions('Converted', 'Sales Representative'),
      []
    );
    assert.deepEqual(getAvailableLeadTransitions('Converted', 'Admin'), [
      'Qualified',
      'Proposal',
      'Lost',
    ]);

    assert.equal(requiresStatusChangeReason('Lost', 'Contacted'), true);
    assert.equal(requiresStatusChangeReason('New', 'Contacted'), false);

    assert.match(
      validateLeadStatusUpdate({
        fromStatus: 'Lost',
        toStatus: 'Contacted',
        reason: '',
        userRole: 'Sales Representative',
      }),
      /reason/i
    );
    assert.equal(
      validateLeadStatusUpdate({
        fromStatus: 'Lost',
        toStatus: 'Contacted',
        reason: 'Customer requested follow-up',
        userRole: 'Sales Representative',
      }),
      ''
    );
    assert.match(
      validateLeadStatusUpdate({
        fromStatus: 'Converted',
        toStatus: 'Lost',
        reason: 'Attempt',
        userRole: 'Sales Representative',
      }),
      /valid status transition/i
    );
  });

  it('formats API validation details and fallback error messages', () => {
    const detailedErr = {
      response: {
        data: {
          message: 'Request validation failed',
          error: { details: [{ message: 'name is required' }] },
        },
      },
    };
    assert.equal(extractApiErrorMessage(detailedErr), 'name is required');
    assert.equal(
      extractApiErrorMessage({ response: { data: { message: 'Conflict' } } }),
      'Conflict'
    );
    assert.equal(extractApiErrorMessage({}, 'Fallback'), 'Fallback');
  });

  it('formats website activity labels and metadata summaries cleanly', () => {
    assert.equal(
      formatActivityEventLabel('pricing_page_visit'),
      'Pricing Page Visit'
    );
    assert.equal(
      formatActivityEventLabel('contact_form_submission'),
      'Contact Form Submission'
    );
    assert.equal(formatActivityEventLabel('custom_event'), 'custom_event');
    assert.equal(formatActivityEventLabel(''), 'Unknown Activity');

    assert.equal(formatActivityMetadataSummary(null), '—');
    assert.equal(formatActivityMetadataSummary({}), '—');
    assert.equal(
      formatActivityMetadataSummary({
        asset: 'ERP-Brochure.pdf',
        plan: 'Enterprise',
        ignored: '',
      }),
      'asset: ERP-Brochure.pdf · plan: Enterprise'
    );
  });

  it('supports intent classification query building, tones, and scoring window formatting', () => {
    assert.deepEqual(INTENT_CLASSIFICATIONS, [
      'Low Intent',
      'Medium Intent',
      'High Intent',
    ]);
    assert.equal(getIntentTone('Low Intent'), 'low');
    assert.equal(getIntentTone('Medium Intent'), 'medium');
    assert.equal(getIntentTone('High Intent'), 'high');

    assert.deepEqual(
      buildCompanyListQuery({
        search: '  Apex ',
        industry: '',
        location: 'Pune',
        status: 'Prospect',
        intentClassification: 'High Intent',
        sortBy: 'intentScore',
        sortOrder: 'desc',
        page: 2,
        limit: 10,
      }),
      {
        page: 2,
        limit: 10,
        sortBy: 'intentScore',
        sortOrder: 'desc',
        search: 'Apex',
        location: 'Pune',
        status: 'Prospect',
        intentClassification: 'High Intent',
      }
    );

    assert.equal(formatIntentWindow('', ''), 'Rolling 30-day window');
    const formatted = formatIntentWindow(
      '2026-11-01T00:00:00.000Z',
      '2026-12-01T00:00:00.000Z'
    );
    assert.ok(formatted.includes('–'));
  });

  it('validates campaign forms, builds targeting queries, and normalizes dashboard analytics safely', () => {
    assert.deepEqual(CAMPAIGN_STATUSES, [
      'Draft',
      'Active',
      'Paused',
      'Completed',
    ]);

    const invalidCampaign = validateCampaignForm({
      name: 'A',
      minimumIntentScore: 150,
      status: 'Invalid',
      startDate: '2026-05-10',
      endDate: '2026-05-01',
    });
    assert.ok(invalidCampaign.name);
    assert.ok(invalidCampaign.minimumIntentScore);
    assert.ok(invalidCampaign.status);
    assert.ok(invalidCampaign.endDate);

    assert.deepEqual(
      validateCampaignForm({
        name: 'Q2 Jewellery ABM',
        minimumIntentScore: 60,
        status: 'Active',
        startDate: '2026-04-01',
        endDate: '2026-06-30',
      }),
      {}
    );

    assert.deepEqual(
      buildCampaignListQuery({
        search: '  Jewel ',
        status: 'Active',
        targetIndustry: 'Jewellery',
        sortBy: 'name',
        sortOrder: 'asc',
        page: 2,
        limit: 5,
      }),
      {
        page: 2,
        limit: 5,
        sortBy: 'name',
        sortOrder: 'asc',
        search: 'Jewel',
        status: 'Active',
        targetIndustry: 'Jewellery',
      }
    );

    assert.deepEqual(
      buildCampaignMatchingQuery({
        targetIndustry: 'Jewellery',
        targetLocation: 'India',
        targetCompanySize: 'Medium',
        minimumIntentScore: '60',
      }),
      {
        targetIndustry: 'Jewellery',
        targetLocation: 'India',
        targetCompanySize: 'Medium',
        minimumIntentScore: 60,
      }
    );

    assert.equal(formatCurrencyUsd(45000), '$45,000');
    assert.equal(formatCurrencyUsd(null), '$0');

    const emptyAnalytics = normalizeDashboardAnalytics({});
    assert.equal(emptyAnalytics.summary.totalCompanies, 0);
    assert.equal(emptyAnalytics.summary.conversionRate, 0);
    assert.deepEqual(emptyAnalytics.charts.leadsByStatus, []);
    assert.deepEqual(emptyAnalytics.charts.salesRepPerformance, []);

    const populated = normalizeDashboardAnalytics({
      scope: {
        role: 'Admin',
        canViewLeads: true,
        canViewCampaigns: true,
        canViewSalesRepPerf: true,
      },
      summary: {
        totalCompanies: 10,
        convertedLeads: 2,
        conversionRate: 40,
        revenuePipeline: 85000,
      },
      charts: {
        leadsByStatus: [{ status: 'New', count: 3, totalValue: 85000 }],
      },
    });
    assert.equal(populated.summary.totalCompanies, 10);
    assert.equal(populated.summary.revenuePipeline, 85000);
    assert.equal(populated.charts.leadsByStatus.length, 1);
  });
});

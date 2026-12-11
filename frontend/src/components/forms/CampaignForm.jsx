import { useState } from 'react';
import {
  buildCampaignMatchingQuery,
  CAMPAIGN_STATUSES,
  validateCampaignForm,
} from '../../utils/crmHelpers';

function formatDateInput(value) {
  if (!value) {
    return '';
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return parsed.toISOString().slice(0, 10);
}

export default function CampaignForm({
  initialValues = {},
  submitLabel = 'Save Campaign',
  onSubmit,
  onCancel,
  onPreviewMatches,
  isPreviewLoading = false,
  isSubmitting = false,
  serverError = '',
}) {
  const [form, setForm] = useState({
    name: initialValues.name || '',
    description: initialValues.description || '',
    status: initialValues.status || 'Draft',
    targetIndustry: initialValues.targetIndustry || '',
    targetLocation: initialValues.targetLocation || '',
    targetCompanySize: initialValues.targetCompanySize || '',
    minimumIntentScore:
      initialValues.minimumIntentScore !== undefined &&
      initialValues.minimumIntentScore !== null
        ? String(initialValues.minimumIntentScore)
        : '',
    startDate: formatDateInput(initialValues.startDate),
    endDate: formatDateInput(initialValues.endDate),
  });
  const [fieldErrors, setFieldErrors] = useState({});

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function buildPayload() {
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      status: form.status,
      targetIndustry: form.targetIndustry.trim(),
      targetLocation: form.targetLocation.trim(),
      targetCompanySize: form.targetCompanySize.trim(),
    };

    payload.minimumIntentScore =
      form.minimumIntentScore !== '' ? Number(form.minimumIntentScore) : null;
    payload.startDate = form.startDate || null;
    payload.endDate = form.endDate || null;

    return payload;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateCampaignForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    await onSubmit(buildPayload());
  }

  async function handlePreviewClick() {
    const errors = validateCampaignForm({
      ...form,
      name: form.name.trim() || 'Preview',
    });
    setFieldErrors((prev) => ({
      ...prev,
      minimumIntentScore: errors.minimumIntentScore,
    }));
    if (errors.minimumIntentScore || typeof onPreviewMatches !== 'function') {
      return;
    }

    await onPreviewMatches(buildCampaignMatchingQuery(form));
  }

  return (
    <form className="mp-form" onSubmit={handleSubmit} noValidate>
      {serverError && (
        <div className="mp-alert mp-alert--error" role="alert">
          {serverError}
        </div>
      )}

      <div className="mp-form-grid">
        <div className="mp-field">
          <label className="mp-label" htmlFor="campaign-name">
            Campaign Name *
          </label>
          <input
            id="campaign-name"
            name="name"
            type="text"
            className="mp-input"
            value={form.name}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.name && (
            <span className="mp-field-error">{fieldErrors.name}</span>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="campaign-status">
            Status
          </label>
          <select
            id="campaign-status"
            name="status"
            className="mp-input"
            value={form.status}
            onChange={handleChange}
            disabled={isSubmitting}
          >
            {CAMPAIGN_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          {fieldErrors.status && (
            <span className="mp-field-error">{fieldErrors.status}</span>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="campaign-industry">
            Target Industry
          </label>
          <input
            id="campaign-industry"
            name="targetIndustry"
            type="text"
            className="mp-input"
            placeholder="e.g. Jewellery"
            value={form.targetIndustry}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="campaign-location">
            Target Location
          </label>
          <input
            id="campaign-location"
            name="targetLocation"
            type="text"
            className="mp-input"
            placeholder="e.g. India"
            value={form.targetLocation}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="campaign-size">
            Target Company Size
          </label>
          <input
            id="campaign-size"
            name="targetCompanySize"
            type="text"
            className="mp-input"
            placeholder="e.g. Medium"
            value={form.targetCompanySize}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="campaign-min-intent">
            Minimum Intent Score (0–100)
          </label>
          <input
            id="campaign-min-intent"
            name="minimumIntentScore"
            type="number"
            min="0"
            max="100"
            className="mp-input"
            placeholder="e.g. 60"
            value={form.minimumIntentScore}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.minimumIntentScore && (
            <span className="mp-field-error">
              {fieldErrors.minimumIntentScore}
            </span>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="campaign-start">
            Start Date
          </label>
          <input
            id="campaign-start"
            name="startDate"
            type="date"
            className="mp-input"
            value={form.startDate}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="campaign-end">
            End Date
          </label>
          <input
            id="campaign-end"
            name="endDate"
            type="date"
            className="mp-input"
            value={form.endDate}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.endDate && (
            <span className="mp-field-error">{fieldErrors.endDate}</span>
          )}
        </div>
      </div>

      <div className="mp-field">
        <label className="mp-label" htmlFor="campaign-description">
          Description
        </label>
        <textarea
          id="campaign-description"
          name="description"
          rows={3}
          className="mp-input"
          value={form.description}
          onChange={handleChange}
          disabled={isSubmitting}
        />
      </div>

      <div className="mp-action-row mp-action-row--flush">
        <button
          type="submit"
          className="mp-btn mp-btn--primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Saving...' : submitLabel}
        </button>
        {typeof onPreviewMatches === 'function' && (
          <button
            type="button"
            className="mp-btn"
            disabled={isSubmitting || isPreviewLoading}
            onClick={handlePreviewClick}
          >
            {isPreviewLoading ? 'Matching...' : 'Preview Matching Companies'}
          </button>
        )}
        {typeof onCancel === 'function' && (
          <button
            type="button"
            className="mp-btn"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

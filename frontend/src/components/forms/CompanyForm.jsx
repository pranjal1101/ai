import { useState } from 'react';
import {
  COMPANY_STATUSES,
  validateCompanyForm,
} from '../../utils/crmHelpers';

export default function CompanyForm({
  initialValues = {},
  submitLabel = 'Save Company',
  onSubmit,
  onCancel,
  isSubmitting = false,
  serverError = '',
}) {
  const [form, setForm] = useState({
    name: initialValues.name || '',
    website: initialValues.website || '',
    industry: initialValues.industry || '',
    location: initialValues.location || '',
    employeeCount:
      initialValues.employeeCount !== undefined && initialValues.employeeCount !== null
        ? String(initialValues.employeeCount)
        : '',
    annualRevenue:
      initialValues.annualRevenue !== undefined && initialValues.annualRevenue !== null
        ? String(initialValues.annualRevenue)
        : '',
    companySize: initialValues.companySize || '',
    status: initialValues.status || 'Prospect',
  });
  const [fieldErrors, setFieldErrors] = useState({});

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateCompanyForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = {
      name: form.name.trim(),
      website: form.website.trim(),
      industry: form.industry.trim(),
      location: form.location.trim(),
      companySize: form.companySize.trim(),
      status: form.status,
    };

    if (form.employeeCount !== '') {
      payload.employeeCount = Number(form.employeeCount);
    }
    if (form.annualRevenue !== '') {
      payload.annualRevenue = Number(form.annualRevenue);
    }

    await onSubmit(payload);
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
          <label className="mp-label" htmlFor="company-name">
            Company Name *
          </label>
          <input
            id="company-name"
            name="name"
            type="text"
            className="mp-input"
            value={form.name}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.name && (
            <p className="mp-field-error">{fieldErrors.name}</p>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="company-status">
            Status
          </label>
          <select
            id="company-status"
            name="status"
            className="mp-input"
            value={form.status}
            onChange={handleChange}
            disabled={isSubmitting}
          >
            {COMPANY_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          {fieldErrors.status && (
            <p className="mp-field-error">{fieldErrors.status}</p>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="company-industry">
            Industry
          </label>
          <input
            id="company-industry"
            name="industry"
            type="text"
            className="mp-input"
            value={form.industry}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="company-location">
            Location
          </label>
          <input
            id="company-location"
            name="location"
            type="text"
            className="mp-input"
            value={form.location}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="company-website">
            Website
          </label>
          <input
            id="company-website"
            name="website"
            type="text"
            className="mp-input"
            value={form.website}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="company-size">
            Company Size
          </label>
          <input
            id="company-size"
            name="companySize"
            type="text"
            className="mp-input"
            placeholder="e.g. Small, Medium, Large"
            value={form.companySize}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="company-employees">
            Employee Count
          </label>
          <input
            id="company-employees"
            name="employeeCount"
            type="number"
            min="0"
            className="mp-input"
            value={form.employeeCount}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.employeeCount && (
            <p className="mp-field-error">{fieldErrors.employeeCount}</p>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="company-revenue">
            Annual Revenue
          </label>
          <input
            id="company-revenue"
            name="annualRevenue"
            type="number"
            min="0"
            className="mp-input"
            value={form.annualRevenue}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.annualRevenue && (
            <p className="mp-field-error">{fieldErrors.annualRevenue}</p>
          )}
        </div>
      </div>

      <div className="mp-action-row">
        <button
          type="submit"
          className="mp-btn mp-btn--primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Saving...' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            className="mp-btn"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

import { useState } from 'react';
import { validateContactForm } from '../../utils/crmHelpers';

export default function ContactForm({
  initialValues = {},
  companies = [],
  submitLabel = 'Save Contact',
  onSubmit,
  onCancel,
  isSubmitting = false,
  serverError = '',
}) {
  const initialCompanyId =
    typeof initialValues.companyId === 'object'
      ? initialValues.companyId?._id || ''
      : initialValues.companyId || '';

  const [form, setForm] = useState({
    firstName: initialValues.firstName || '',
    lastName: initialValues.lastName || '',
    email: initialValues.email || '',
    phone: initialValues.phone || '',
    designation: initialValues.designation || '',
    companyId: initialCompanyId,
  });
  const [fieldErrors, setFieldErrors] = useState({});

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateContactForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    await onSubmit({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      designation: form.designation.trim(),
      companyId: form.companyId,
    });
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
          <label className="mp-label" htmlFor="contact-firstName">
            First Name *
          </label>
          <input
            id="contact-firstName"
            name="firstName"
            type="text"
            className="mp-input"
            value={form.firstName}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.firstName && (
            <p className="mp-field-error">{fieldErrors.firstName}</p>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="contact-lastName">
            Last Name *
          </label>
          <input
            id="contact-lastName"
            name="lastName"
            type="text"
            className="mp-input"
            value={form.lastName}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.lastName && (
            <p className="mp-field-error">{fieldErrors.lastName}</p>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="contact-email">
            Email *
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            className="mp-input"
            value={form.email}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.email && (
            <p className="mp-field-error">{fieldErrors.email}</p>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="contact-company">
            Company *
          </label>
          <select
            id="contact-company"
            name="companyId"
            className="mp-input"
            value={form.companyId}
            onChange={handleChange}
            disabled={isSubmitting}
          >
            <option value="">Select a company...</option>
            {companies.map((company) => (
              <option key={company._id} value={company._id}>
                {company.name}
                {company.status === 'Inactive' ? ' (Inactive)' : ''}
              </option>
            ))}
          </select>
          {fieldErrors.companyId && (
            <p className="mp-field-error">{fieldErrors.companyId}</p>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="contact-phone">
            Phone
          </label>
          <input
            id="contact-phone"
            name="phone"
            type="text"
            className="mp-input"
            value={form.phone}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="contact-designation">
            Designation
          </label>
          <input
            id="contact-designation"
            name="designation"
            type="text"
            className="mp-input"
            value={form.designation}
            onChange={handleChange}
            disabled={isSubmitting}
          />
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

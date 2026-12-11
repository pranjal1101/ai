import { useState } from 'react';
import { validateLeadForm } from '../../utils/crmHelpers';

export default function LeadForm({
  initialValues = {},
  companies = [],
  contacts = [],
  assignees = [],
  showAssigneeField = false,
  isEdit = false,
  submitLabel = 'Save Lead',
  onSubmit,
  onCancel,
  isSubmitting = false,
  serverError = '',
}) {
  const initialCompanyId =
    typeof initialValues.companyId === 'object'
      ? initialValues.companyId?._id || ''
      : initialValues.companyId || '';
  const initialContactId =
    typeof initialValues.contactId === 'object'
      ? initialValues.contactId?._id || ''
      : initialValues.contactId || '';
  const initialAssigneeId =
    typeof initialValues.assignedTo === 'object'
      ? initialValues.assignedTo?._id || ''
      : initialValues.assignedTo || '';

  const [form, setForm] = useState({
    title: initialValues.title || '',
    companyId: initialCompanyId,
    contactId: initialContactId,
    assignedTo: initialAssigneeId,
    estimatedValue:
      initialValues.estimatedValue !== undefined &&
      initialValues.estimatedValue !== null
        ? String(initialValues.estimatedValue)
        : '',
    notes: initialValues.notes || '',
  });
  const [fieldErrors, setFieldErrors] = useState({});

  const filteredContacts = contacts.filter((c) => {
    const contactCompanyId =
      typeof c.companyId === 'object' ? c.companyId?._id : c.companyId;
    return form.companyId && String(contactCompanyId) === String(form.companyId);
  });

  function handleChange(event) {
    const { name, value } = event.target;
    if (name === 'companyId') {
      setForm((prev) => ({ ...prev, companyId: value, contactId: '' }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateLeadForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = {
      title: form.title.trim(),
      companyId: form.companyId,
      contactId: form.contactId || null,
      notes: form.notes.trim(),
    };

    if (form.estimatedValue !== '') {
      payload.estimatedValue = Number(form.estimatedValue);
    }

    if (!isEdit && showAssigneeField && form.assignedTo) {
      payload.assignedTo = form.assignedTo;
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
          <label className="mp-label" htmlFor="lead-title">
            Lead Title *
          </label>
          <input
            id="lead-title"
            name="title"
            type="text"
            className="mp-input"
            value={form.title}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.title && (
            <p className="mp-field-error">{fieldErrors.title}</p>
          )}
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="lead-company">
            Company *
          </label>
          <select
            id="lead-company"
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
          <label className="mp-label" htmlFor="lead-contact">
            Associated Contact
          </label>
          <select
            id="lead-contact"
            name="contactId"
            className="mp-input"
            value={form.contactId}
            onChange={handleChange}
            disabled={isSubmitting || !form.companyId}
          >
            <option value="">
              {form.companyId
                ? 'None selected'
                : 'Select a company first...'}
            </option>
            {filteredContacts.map((contact) => (
              <option key={contact._id} value={contact._id}>
                {contact.firstName} {contact.lastName} ({contact.email})
              </option>
            ))}
          </select>
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="lead-estimatedValue">
            Estimated Value
          </label>
          <input
            id="lead-estimatedValue"
            name="estimatedValue"
            type="number"
            min="0"
            className="mp-input"
            value={form.estimatedValue}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.estimatedValue && (
            <p className="mp-field-error">{fieldErrors.estimatedValue}</p>
          )}
        </div>

        {!isEdit && showAssigneeField && (
          <div className="mp-field">
            <label className="mp-label" htmlFor="lead-assignee">
              Assign To (Sales Representative)
            </label>
            <select
              id="lead-assignee"
              name="assignedTo"
              className="mp-input"
              value={form.assignedTo}
              onChange={handleChange}
              disabled={isSubmitting}
            >
              <option value="">Unassigned</option>
              {assignees.map((rep) => (
                <option key={rep._id} value={rep._id}>
                  {rep.name} ({rep.email})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="mp-field">
        <label className="mp-label" htmlFor="lead-notes">
          Notes
        </label>
        <textarea
          id="lead-notes"
          name="notes"
          rows="3"
          className="mp-input"
          value={form.notes}
          onChange={handleChange}
          disabled={isSubmitting}
        />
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

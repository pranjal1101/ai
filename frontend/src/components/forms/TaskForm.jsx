import { useState } from 'react';
import { TASK_STATUSES, validateTaskForm } from '../../utils/crmHelpers';

function toDateInputValue(isoOrDate) {
  if (!isoOrDate) {
    return '';
  }
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toISOString().slice(0, 10);
}

export default function TaskForm({
  initialValues = {},
  companies = [],
  leads = [],
  assignees = [],
  showAssigneeField = false,
  isEdit = false,
  submitLabel = 'Save Task',
  onSubmit,
  onCancel,
  isSubmitting = false,
  serverError = '',
}) {
  const initialAssigneeId =
    typeof initialValues.assignedTo === 'object'
      ? initialValues.assignedTo?._id || ''
      : initialValues.assignedTo || '';
  const initialCompanyId =
    typeof initialValues.companyId === 'object'
      ? initialValues.companyId?._id || ''
      : initialValues.companyId || '';
  const initialLeadId =
    typeof initialValues.leadId === 'object'
      ? initialValues.leadId?._id || ''
      : initialValues.leadId || '';

  const [form, setForm] = useState({
    title: initialValues.title || '',
    description: initialValues.description || '',
    assignedTo: initialAssigneeId,
    companyId: initialCompanyId,
    leadId: initialLeadId,
    dueDate: toDateInputValue(initialValues.dueDate),
    status: initialValues.status || 'Pending',
  });
  const [fieldErrors, setFieldErrors] = useState({});

  const filteredLeads = leads.filter((lead) => {
    if (!form.companyId) {
      return true;
    }
    const leadCompanyId =
      typeof lead.companyId === 'object' ? lead.companyId?._id : lead.companyId;
    return String(leadCompanyId) === String(form.companyId);
  });

  function handleChange(event) {
    const { name, value } = event.target;
    if (name === 'companyId') {
      setForm((prev) => ({
        ...prev,
        companyId: value,
        leadId: value ? '' : prev.leadId,
      }));
      return;
    }
    if (name === 'leadId' && value) {
      const selectedLead = leads.find((l) => String(l._id) === String(value));
      const derivedCompanyId =
        typeof selectedLead?.companyId === 'object'
          ? selectedLead.companyId?._id
          : selectedLead?.companyId;
      setForm((prev) => ({
        ...prev,
        leadId: value,
        companyId: derivedCompanyId || prev.companyId,
      }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateTaskForm(form, { requireAssignee: showAssigneeField });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      companyId: form.companyId || null,
      leadId: form.leadId || null,
      dueDate: form.dueDate || null,
      status: form.status || 'Pending',
    };

    if (showAssigneeField && form.assignedTo) {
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
          <label className="mp-label" htmlFor="task-title">
            Task Title *
          </label>
          <input
            id="task-title"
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
          <label className="mp-label" htmlFor="task-status">
            Status
          </label>
          <select
            id="task-status"
            name="status"
            className="mp-input"
            value={form.status}
            onChange={handleChange}
            disabled={isSubmitting}
          >
            {TASK_STATUSES.map((status) => (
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
          <label className="mp-label" htmlFor="task-due-date">
            Due Date
          </label>
          <input
            id="task-due-date"
            name="dueDate"
            type="date"
            className="mp-input"
            value={form.dueDate}
            onChange={handleChange}
            disabled={isSubmitting}
          />
          {fieldErrors.dueDate && (
            <p className="mp-field-error">{fieldErrors.dueDate}</p>
          )}
        </div>

        {showAssigneeField && (
          <div className="mp-field">
            <label className="mp-label" htmlFor="task-assignee">
              Assignee *
            </label>
            <select
              id="task-assignee"
              name="assignedTo"
              className="mp-input"
              value={form.assignedTo}
              onChange={handleChange}
              disabled={isSubmitting}
            >
              <option value="">Select an assignee...</option>
              {assignees.map((assignee) => (
                <option key={assignee._id} value={assignee._id}>
                  {assignee.name} ({assignee.role})
                </option>
              ))}
            </select>
            {fieldErrors.assignedTo && (
              <p className="mp-field-error">{fieldErrors.assignedTo}</p>
            )}
          </div>
        )}

        <div className="mp-field">
          <label className="mp-label" htmlFor="task-company">
            Related Company
          </label>
          <select
            id="task-company"
            name="companyId"
            className="mp-input"
            value={form.companyId}
            onChange={handleChange}
            disabled={isSubmitting}
          >
            <option value="">None selected</option>
            {companies.map((company) => (
              <option key={company._id} value={company._id}>
                {company.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mp-field">
          <label className="mp-label" htmlFor="task-lead">
            Related Lead
          </label>
          <select
            id="task-lead"
            name="leadId"
            className="mp-input"
            value={form.leadId}
            onChange={handleChange}
            disabled={isSubmitting}
          >
            <option value="">None selected</option>
            {filteredLeads.map((lead) => (
              <option key={lead._id} value={lead._id}>
                {lead.title} ({lead.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mp-field">
        <label className="mp-label" htmlFor="task-description">
          Description
        </label>
        <textarea
          id="task-description"
          name="description"
          rows={3}
          className="mp-input mp-textarea"
          value={form.description}
          onChange={handleChange}
          disabled={isSubmitting}
        />
        {fieldErrors.description && (
          <p className="mp-field-error">{fieldErrors.description}</p>
        )}
      </div>

      <div className="mp-button-row">
        <button
          type="submit"
          className="mp-btn mp-btn--primary"
          disabled={isSubmitting}
        >
          {isSubmitting
            ? 'Saving...'
            : isEdit
              ? submitLabel || 'Update Task'
              : submitLabel}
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

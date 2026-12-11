import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ContactForm from '../../components/forms/ContactForm';
import AppHeader from '../../components/layout/AppHeader';
import { fetchCompanies } from '../../services/companyService';
import {
  deleteContact,
  fetchContactById,
  updateContact,
} from '../../services/contactService';
import { extractApiErrorMessage } from '../../utils/crmHelpers';

export default function ContactDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [contact, setContact] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchContactById(id),
      fetchCompanies({ limit: 100, sortBy: 'name', sortOrder: 'asc' }),
    ])
      .then(([contactRes, companiesRes]) => {
        if (cancelled) return;
        setContact(contactRes.data?.contact || null);
        setCompanies(companiesRes.data?.items || []);
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(
          extractApiErrorMessage(error, 'Failed to load contact details.')
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleUpdate(payload) {
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await updateContact(id, payload);
      setContact(res.data?.contact || null);
      setIsEditing(false);
      setFeedbackMessage('Contact updated successfully.');
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to update contact.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete() {
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await deleteContact(id);
      navigate('/contacts', { replace: true });
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to delete contact.')
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <div className="mp-breadcrumb">
          <Link to="/contacts" className="mp-link">
            ← Back to Contacts
          </Link>
        </div>

        {isLoading ? (
          <section className="mp-card" role="status">
            <p className="mp-lead">Loading contact details...</p>
          </section>
        ) : errorMessage && !contact ? (
          <section className="mp-card">
            <div className="mp-alert mp-alert--error" role="alert">
              {errorMessage}
            </div>
          </section>
        ) : contact ? (
          <section className="mp-card">
            <div className="mp-section-header">
              <div>
                <h1 className="mp-heading">
                  {contact.firstName} {contact.lastName}
                </h1>
                <p className="mp-lead">{contact.designation || 'Contact'}</p>
              </div>
              <div className="mp-action-row mp-action-row--flush">
                <button
                  type="button"
                  className="mp-btn"
                  onClick={() => {
                    setFormError('');
                    setIsEditing((prev) => !prev);
                  }}
                >
                  {isEditing ? 'Cancel Edit' : 'Edit Contact'}
                </button>
                <button
                  type="button"
                  className="mp-btn mp-btn--danger"
                  disabled={isSubmitting}
                  onClick={handleDelete}
                >
                  Delete Contact
                </button>
              </div>
            </div>

            {feedbackMessage && (
              <div className="mp-alert mp-alert--success" role="status">
                {feedbackMessage}
              </div>
            )}

            {errorMessage && (
              <div className="mp-alert mp-alert--error" role="alert">
                {errorMessage}
              </div>
            )}

            {isEditing ? (
              <div className="mp-subcard">
                <ContactForm
                  key={contact._id}
                  initialValues={contact}
                  companies={companies}
                  submitLabel="Save Changes"
                  onSubmit={handleUpdate}
                  onCancel={() => setIsEditing(false)}
                  isSubmitting={isSubmitting}
                  serverError={formError}
                />
              </div>
            ) : (
              <div className="mp-meta-grid">
                <div className="mp-meta-item">
                  <div className="mp-meta-key">Email</div>
                  <div className="mp-meta-val">{contact.email}</div>
                </div>
                <div className="mp-meta-item">
                  <div className="mp-meta-key">Phone</div>
                  <div className="mp-meta-val">{contact.phone || '—'}</div>
                </div>
                <div className="mp-meta-item">
                  <div className="mp-meta-key">Designation</div>
                  <div className="mp-meta-val">
                    {contact.designation || '—'}
                  </div>
                </div>
                <div className="mp-meta-item">
                  <div className="mp-meta-key">Company</div>
                  <div className="mp-meta-val">
                    {contact.companyId ? (
                      <Link
                        to={`/companies/${contact.companyId._id}`}
                        className="mp-link"
                      >
                        {contact.companyId.name}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}

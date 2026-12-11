import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { apiRequest } from '../utils/api';

const FAQS = [
  {
    q: 'How do I report a safety issue?',
    a: 'Open the User Panel, click "+ Report Issue", upload a clear photo, pin the spot on the map, and submit.',
  },
  {
    q: 'What if I deny browser GPS location permission?',
    a: 'No problem! Simply click anywhere on the map or drag the marker pin to select the exact location manually.',
  },
  {
    q: 'How are complaints verified and closed?',
    a: 'Admin verifies your report and assigns a worker. After the worker uploads a completion photo, Admin reviews it and marks it Resolved.',
  },
  {
    q: 'How do Admin and Worker logins work?',
    a: 'There are no passwords or OTPs. Seeded Admin and Worker emails automatically open the Admin Panel or Management Panel.',
  },
];

export default function HelpPage() {
  const { user } = useAuth();
  const { t } = useLang();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSuccess('');
    setError('');
    setSending(true);

    try {
      const data = await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          subject,
          message: messageText,
        }),
      });
      setSuccess(data.message);
      setSubject('');
      setMessageText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="container">
      <div className="panel-header">
        <div>
          <h1 className="card-title">{t('helpTitle')}</h1>
          <p className="card-subtitle">{t('helpSubtitle')}</p>
        </div>
      </div>

      <div className="detail-grid">
        <div className="card">
          <h2 className="section-heading">{t('faqHeading')}</h2>
          <div className="faq-list">
            {FAQS.map((item, idx) => (
              <div key={idx} className="faq-item">
                <h4>{item.q}</h4>
                <p>{item.a}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 className="section-heading">{t('contactHeading')}</h2>
          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="contact-name">
                Name
              </label>
              <input
                id="contact-name"
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="contact-email">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="contact-subject">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                className="form-input"
                placeholder="e.g. Question about my complaint"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="contact-msg">
                Message
              </label>
              <textarea
                id="contact-msg"
                rows="4"
                className="form-input form-textarea"
                placeholder="Write your message..."
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={sending}>
              {sending ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

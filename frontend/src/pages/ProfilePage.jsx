import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { apiRequest } from '../utils/api';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { t } = useLang();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    setSaving(true);

    try {
      const data = await apiRequest('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ name, phone }),
      });
      updateUser(data.user);
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container auth-wrapper">
      <div className="card">
        <div className="panel-header" style={{ marginBottom: '12px' }}>
          <h1 className="card-title">{t('profileTitle')}</h1>
          <span className="role-pill">{user?.role}</span>
        </div>
        <p className="card-subtitle">{t('profileSubtitle')}</p>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="profile-email">
              Email Address
            </label>
            <input
              id="profile-email"
              type="email"
              className="form-input"
              value={user?.email || ''}
              disabled
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="profile-name">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="profile-phone">
              Phone Number (optional)
            </label>
            <input
              id="profile-phone"
              type="tel"
              className="form-input"
              placeholder="Optional phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
            {saving ? 'Saving...' : t('saveChanges')}
          </button>
        </form>
      </div>
    </div>
  );
}

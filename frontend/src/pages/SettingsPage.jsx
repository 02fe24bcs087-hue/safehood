import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { apiRequest } from '../utils/api';

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const { lang, changeLanguage, t } = useLang();

  const [selectedLang, setSelectedLang] = useState(user?.language || lang || 'en');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.notificationsEnabled !== false
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSave(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    setSaving(true);

    try {
      const data = await apiRequest('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          language: selectedLang,
          notificationsEnabled,
        }),
      });
      updateUser(data.user);
      changeLanguage(selectedLang);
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
        <h1 className="card-title">{t('settingsTitle')}</h1>
        <p className="card-subtitle">{t('settingsSubtitle')}</p>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label" htmlFor="settings-lang">
              {t('languageLabel')}
            </label>
            <select
              id="settings-lang"
              className="form-input"
              value={selectedLang}
              onChange={(e) => {
                setSelectedLang(e.target.value);
                changeLanguage(e.target.value);
              }}
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </div>

          <div className="form-group setting-toggle-row">
            <div>
              <strong>{t('notificationsToggleLabel')}</strong>
              <p className="location-hint">
                Receive alerts when status changes, tasks are assigned, or repairs finish.
              </p>
            </div>
            <input
              type="checkbox"
              className="toggle-checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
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

import { useEffect, useState } from 'react';
import { Phone, Mail, UsersRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../utils/api';
import { VerifiedBadge } from '../components/StatusBadge';

/**
 * Unified Profile + Stats + Settings (Hindi/English, Notifications) + Help & Contact page.
 */
export default function ProfileSettingsPage() {
  const { user, updateUser } = useAuth();
  const { lang, changeLanguage, t } = useLang();
  const { showToast } = useToast();

  const [stats, setStats] = useState(null);
  const [myTeams, setMyTeams] = useState([]);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [selectedLang, setSelectedLang] = useState(user?.language || lang || 'en');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.notificationsEnabled !== false
  );
  const [saving, setSaving] = useState(false);

  // Help / Contact form
  const [subject, setSubject] = useState('');
  const [messageText, setMessageText] = useState('');
  const [sendingHelp, setSendingHelp] = useState(false);

  useEffect(() => {
    apiRequest('/api/complaints/stats')
      .then((data) => setStats(data))
      .catch(() => {});

    if (user?.role === 'worker') {
      apiRequest('/api/teams/my')
        .then((data) => setMyTeams(data.teams || []))
        .catch(() => {});
    }
  }, [user?.role]);

  async function handleSaveProfileAndSettings(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiRequest('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          phone,
          language: selectedLang,
          notificationsEnabled,
        }),
      });
      updateUser(data.user);
      changeLanguage(selectedLang);
      showToast('Profile & settings saved!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSendHelp(e) {
    e.preventDefault();
    setSendingHelp(true);
    try {
      const data = await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: user?.name || name,
          email: user?.email || '',
          subject,
          message: messageText,
        }),
      });
      showToast(data.message);
      setSubject('');
      setMessageText('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingHelp(false);
    }
  }

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <h1 className="page-title">{t('profile')}</h1>
          <p className="page-subtitle">
            Account details, stats, language (Hindi/English), notifications, and helpline.
          </p>
        </div>
        <span className="role-pill">{user?.role}</span>
      </div>

      {/* Role Stats Summary */}
      {stats && (
        <div className="stats-grid-3" style={{ marginBottom: '20px' }}>
          {user?.role === 'worker' ? (
            <>
              <div className="icon-stat-card">
                <div>
                  <strong className="icon-stat-num">{stats.total}</strong>
                  <span className="icon-stat-label">Assigned Tasks</span>
                </div>
              </div>
              <div className="icon-stat-card">
                <div>
                  <strong className="icon-stat-num">{stats.completed ?? 0}</strong>
                  <span className="icon-stat-label">Tasks Done</span>
                </div>
              </div>
              <div className="icon-stat-card">
                <div>
                  <strong className="icon-stat-num">{stats.verifiedCount ?? 0}</strong>
                  <span className="icon-stat-label">Verified by Admin</span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="icon-stat-card">
                <div>
                  <strong className="icon-stat-num">{stats.total}</strong>
                  <span className="icon-stat-label">Total Reports</span>
                </div>
              </div>
              <div className="icon-stat-card">
                <div>
                  <strong className="icon-stat-num">{stats.resolved}</strong>
                  <span className="icon-stat-label">Resolved</span>
                </div>
              </div>
              <div className="icon-stat-card">
                <div>
                  <strong className="icon-stat-num">{stats.pending}</strong>
                  <span className="icon-stat-label">Pending</span>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Worker Team Card (Change 3) */}
      {user?.role === 'worker' && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <h2 className="section-heading">My Team(s)</h2>
          {myTeams.length === 0 ? (
            <p className="location-hint">
              You are not assigned to any category team yet. Admin can add you on the Teams page.
            </p>
          ) : (
            <div className="stack-list">
              {myTeams.map((team) => (
                <div key={team._id} className="team-list-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    <UsersRound size={17} color="#14532d" />
                    <strong>{team.name}</strong>
                    <span className="badge badge-verified">{team.category} Team</span>
                    {team.verifiedTasks > 0 && (
                      <VerifiedBadge label={`${team.verifiedTasks} Verified`} />
                    )}
                  </div>
                  <p className="location-hint">
                    Team Members:{' '}
                    {(team.workers || []).map((w) => w.name).join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="detail-grid">
        {/* Profile + Settings Form */}
        <div className="card">
          <h2 className="section-heading">Account & Preferences</h2>
          <form onSubmit={handleSaveProfileAndSettings}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input type="email" className="form-input" value={user?.email || ''} disabled />
            </div>

            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number (optional)</label>
              <input
                type="tel"
                maxLength={10}
                className="form-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Language / भाषा</label>
              <select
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
                <strong>In-app Notifications</strong>
                <p className="location-hint">Receive alerts for status updates & tasks.</p>
              </div>
              <input
                type="checkbox"
                className="toggle-checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full btn-shine"
              disabled={saving}
            >
              {saving ? 'Saving...' : t('saveChanges')}
            </button>
          </form>
        </div>

        {/* Help & Contact (Helpline + Email + Contact Form) */}
        <div className="card">
          <h2 className="section-heading">{t('help')}</h2>
          <div className="helpline-box">
            <div className="helpline-row">
              <Phone size={16} color="#166534" />
              <span>
                Civic Helpline: <strong>1800-11-SAFE (1800-11-7233)</strong>
              </span>
            </div>
            <div className="helpline-row">
              <Mail size={16} color="#166534" />
              <span>
                Support Email: <strong>support@safehood.local</strong>
              </span>
            </div>
          </div>

          <form onSubmit={handleSendHelp}>
            <div className="form-group">
              <label className="form-label">Subject</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Need help with a complaint"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Message</label>
              <textarea
                rows="4"
                className="form-input form-textarea"
                placeholder="Describe your question..."
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn-outline btn-full"
              disabled={sendingHelp}
            >
              {sendingHelp ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

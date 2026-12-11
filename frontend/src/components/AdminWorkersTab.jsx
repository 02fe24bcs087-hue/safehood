import { useState } from 'react';
import { apiRequest } from '../utils/api';

/**
 * Admin Workers tab: create new worker accounts and view all employees.
 */
export default function AdminWorkersTab({ workers, onWorkerCreated }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleCreateWorker(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const data = await apiRequest('/api/users/workers', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone }),
      });
      setSuccess(data.message);
      setName('');
      setEmail('');
      setPhone('');
      onWorkerCreated(data.worker);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="detail-grid">
      <div className="card">
        <h2 className="section-heading">Create Worker Account</h2>
        <p className="card-subtitle">
          New workers can log in directly to the Management Panel using this email and phone.
        </p>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form onSubmit={handleCreateWorker}>
          <div className="form-group">
            <label className="form-label" htmlFor="worker-name">
              Full Name
            </label>
            <input
              id="worker-name"
              type="text"
              className="form-input"
              placeholder="e.g. Vikram Singh"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="worker-email">
              Email Address
            </label>
            <input
              id="worker-email"
              type="email"
              className="form-input"
              placeholder="e.g. vikram@safehood.local"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="worker-phone">
              Phone Number
            </label>
            <input
              id="worker-phone"
              type="tel"
              className="form-input"
              placeholder="e.g. 9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
            {saving ? 'Creating Worker...' : 'Create Worker Account'}
          </button>
        </form>
      </div>

      <div className="card">
        <h2 className="section-heading">Workers List ({workers.length})</h2>
        {workers.length === 0 ? (
          <p className="location-hint">No worker accounts created yet.</p>
        ) : (
          <div className="workers-list">
            {workers.map((w) => (
              <div key={w._id} className="worker-row">
                <div>
                  <strong>{w.name}</strong>
                  <p className="location-hint">
                    {w.email} • {w.phone || 'No phone'}
                  </p>
                </div>
                <span className="role-pill">worker</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

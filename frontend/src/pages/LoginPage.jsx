import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, Eye, EyeOff, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ACTIVE_PANEL } from '../utils/panelConfig';

const HERO_CONTENT = {
  user: {
    headline: 'Report it. Track it. Make your neighbourhood safer.',
    subtext:
      'Report a broken streetlight, damaged footpath, or civic issue in under a minute — with a photo and live map pin.',
  },
  admin: {
    headline: 'Admin Access — Manage and verify neighbourhood reports.',
    subtext:
      'Review citizen reports, assign field workers, monitor progress, and verify completion proof.',
  },
  management: {
    headline: 'Management Portal — View tasks, update progress and upload proof.',
    subtext:
      'Check assigned tasks by priority, navigate on Google Maps, and upload repair proof photos.',
  },
};

const HERO_PHOTOS = [
  { src: '/photos/street-dusk.webp', alt: 'Safe lit neighbourhood street at dusk' },
  { src: '/photos/worker-streetlight.webp', alt: 'Worker repairing streetlight' },
  { src: '/photos/phone-map-pin.webp', alt: 'Pinning issue location on mobile map' },
];

function getPasswordStrength(pwd) {
  if (!pwd) return { score: 0, label: '', color: '#e2e8f0' };
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd) || /[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: '#dc2626' };
  if (score === 2) return { score: 2, label: 'Fair', color: '#ea580c' };
  if (score === 3) return { score: 3, label: 'Good', color: '#2563eb' };
  return { score: 4, label: 'Strong', color: '#16a34a' };
}

export default function LoginPage({ targetPanel }) {
  const { user, login, register, forgotPassword } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // mode: 'login' | 'register' | 'forgot'
  const [mode, setMode] = useState('login');
  const [photoIdx, setPhotoIdx] = useState(0);

  // Form states
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  // Register fields (User website only)
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Forgot password fields
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Slowly rotate hero photos for Ken Burns effect
  useEffect(() => {
    const timer = setInterval(() => {
      setPhotoIdx((prev) => (prev + 1) % HERO_PHOTOS.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  // Silently wake up Render free-tier backend while user types credentials
  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    fetch(`${apiUrl}/api/health`).catch(() => {});
  }, []);

  if (user && !targetPanel) {
    return <Navigate to="/" replace />;
  }

  const canRegister = ACTIVE_PANEL.key === 'user';
  const hero = HERO_CONTENT[ACTIVE_PANEL.key] || HERO_CONTENT.user;
  const strength = getPasswordStrength(password);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    setSuccess('');
    setPassword('');
    setConfirmPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedIn = await login({ identifier, password });
      showToast(`Welcome back, ${loggedIn.name}!`);
      if (!targetPanel) navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');

    const digits = phone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError('Phone number must be 10 digits starting with 6, 7, 8, or 9.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await register({
        name,
        phone: digits,
        email,
        password,
        confirmPassword,
      });
      showToast(`Account created! Welcome, ${created.name}`);
      if (!targetPanel) navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgot(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await forgotPassword({
        identifier,
        newPassword,
        confirmPassword: confirmNewPassword,
      });
      setSuccess(res.message);
      showToast('Password updated!');
      setTimeout(() => switchMode('login'), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page-shell">
      {/* Slim Top Green Header Bar (NO duplicate logo/tagline in header) */}
      <header className="login-top-strip">
        <div className="login-top-inner">
          <span className="login-top-name">SafeHood</span>
          <span className="login-panel-pill">{ACTIVE_PANEL.defaultTitle}</span>
        </div>
      </header>

      {/* Main Split Hero + Card */}
      <section className="login-split-container page-enter">
        {/* Left Hero Column */}
        <div className="login-hero-col">
          {/* ONE logo on the entire page */}
          <div className="login-brand-row">
            <img src="/photos/logo.png" alt="SafeHood logo" className="login-logo-img" />
            <div>
              <h1 className="login-brand-title">SafeHood</h1>
              <p className="login-brand-tagline">
                Neighbourhood Safety Audit and Improvement Tracker
              </p>
            </div>
          </div>

          <h2 className="login-headline">{hero.headline}</h2>
          <p className="login-subtext">{hero.subtext}</p>

          <div className="hero-photo-frame">
            {HERO_PHOTOS.map((photo, idx) => (
              <img
                key={photo.src}
                src={photo.src}
                alt={photo.alt}
                className={`hero-photo-slide ${idx === photoIdx ? 'active ken-burns' : ''}`}
              />
            ))}
            <div className="hero-chip-row">
              <span className="hero-floating-chip">
                <MapPin size={14} /> Live Map Pin
              </span>
              <span className="hero-floating-chip">
                <Camera size={14} /> Photo Proof
              </span>
            </div>
          </div>
        </div>

        {/* Right Auth Card Column */}
        <div className="login-card-col">
          <div className="auth-card">
            <div className="auth-card-icon">
              <img src="/photos/logo.png" alt="" />
            </div>

            {mode === 'login' && (
              <>
                <h3 className="auth-card-title">Welcome back</h3>
                <p className="auth-card-subtitle">
                  Log in with your phone number or email
                </p>

                {error && <div className="alert alert-error">{error}</div>}
                {success && <div className="alert alert-success">{success}</div>}

                <form onSubmit={handleLogin}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="login-id">
                      Phone Number or Email
                    </label>
                    <input
                      id="login-id"
                      type="text"
                      className="form-input"
                      placeholder="Enter phone number or email"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <div className="label-row">
                      <label className="form-label" htmlFor="login-pwd">
                        Password
                      </label>
                      <button
                        type="button"
                        className="text-link-btn"
                        onClick={() => switchMode('forgot')}
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="password-input-wrap">
                      <input
                        id="login-pwd"
                        type={showPwd ? 'text' : 'password'}
                        className="form-input"
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="eye-toggle-btn"
                        onClick={() => setShowPwd((v) => !v)}
                        aria-label={showPwd ? 'Hide password' : 'Show password'}
                      >
                        {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-full btn-shine"
                    disabled={submitting}
                  >
                    {submitting ? 'Logging in...' : 'Log In'}
                    {!submitting && <ArrowRight size={16} />}
                  </button>
                </form>

                {canRegister && (
                  <p className="auth-switch-text">
                    New here?{' '}
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={() => switchMode('register')}
                    >
                      Register
                    </button>
                  </p>
                )}
              </>
            )}

            {mode === 'register' && canRegister && (
              <>
                <h3 className="auth-card-title">Create your account</h3>
                <p className="auth-card-subtitle">
                  Register once to report and track neighbourhood issues
                </p>

                {error && <div className="alert alert-error">{error}</div>}

                <form onSubmit={handleRegister}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-name">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      className="form-input"
                      placeholder="Enter your full name"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-phone">
                      Phone Number (10 digits)
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      className="form-input"
                      placeholder="Enter 10-digit mobile number"
                      autoComplete="tel"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-email">
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      className="form-input"
                      placeholder="Enter your email address"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-pwd">
                      Password
                    </label>
                    <div className="password-input-wrap">
                      <input
                        id="reg-pwd"
                        type={showPwd ? 'text' : 'password'}
                        className="form-input"
                        placeholder="Create a password (min. 6 characters)"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="eye-toggle-btn"
                        onClick={() => setShowPwd((v) => !v)}
                        aria-label="Toggle password visibility"
                      >
                        {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>

                    {password && (
                      <div className="strength-meter">
                        <div className="strength-bars">
                          {[1, 2, 3, 4].map((lvl) => (
                            <span
                              key={lvl}
                              className="strength-bar"
                              style={{
                                backgroundColor:
                                  lvl <= strength.score ? strength.color : '#e2e8f0',
                              }}
                            />
                          ))}
                        </div>
                        <span className="strength-label" style={{ color: strength.color }}>
                          {strength.label}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-confirm">
                      Confirm Password
                    </label>
                    <input
                      id="reg-confirm"
                      type={showPwd ? 'text' : 'password'}
                      className="form-input"
                      placeholder="Confirm your password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-full btn-shine"
                    disabled={submitting}
                  >
                    {submitting ? 'Creating account...' : 'Create Account'}
                    {!submitting && <ArrowRight size={16} />}
                  </button>
                </form>

                <p className="auth-switch-text">
                  Already have an account?{' '}
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={() => switchMode('login')}
                  >
                    Log In
                  </button>
                </p>
              </>
            )}

            {mode === 'forgot' && (
              <>
                <h3 className="auth-card-title">Reset Password</h3>
                <p className="auth-card-subtitle">
                  Enter your registered phone number or email to set a new password
                </p>

                {error && <div className="alert alert-error">{error}</div>}
                {success && <div className="alert alert-success">{success}</div>}

                <form onSubmit={handleForgot}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="fp-id">
                      Registered Phone or Email
                    </label>
                    <input
                      id="fp-id"
                      type="text"
                      className="form-input"
                      placeholder="Enter registered phone number or email"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="fp-pwd">
                      New Password
                    </label>
                    <div className="password-input-wrap">
                      <input
                        id="fp-pwd"
                        type={showPwd ? 'text' : 'password'}
                        className="form-input"
                        placeholder="Enter new password (min. 6 characters)"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="eye-toggle-btn"
                        onClick={() => setShowPwd((v) => !v)}
                        aria-label="Toggle password visibility"
                      >
                        {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="fp-confirm">
                      Confirm New Password
                    </label>
                    <input
                      id="fp-confirm"
                      type={showPwd ? 'text' : 'password'}
                      className="form-input"
                      placeholder="Confirm new password"
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-full btn-shine"
                    disabled={submitting}
                  >
                    {submitting ? 'Updating...' : 'Reset Password'}
                  </button>
                </form>

                <p className="auth-switch-text">
                  Remembered your password?{' '}
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={() => switchMode('login')}
                  >
                    Back to Log In
                  </button>
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

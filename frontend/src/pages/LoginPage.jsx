import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  ClipboardCheck,
  ClipboardList,
  Eye,
  EyeOff,
  FileCheck,
  HardHat,
  Lock,
  Mail,
  MapPin,
  Phone,
  TrendingUp,
  User,
  UserCog,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { warmupBackend } from '../utils/api';
import { ACTIVE_PANEL } from '../utils/panelConfig';

const PORTAL_THEME = {
  user: {
    bgImage: '/photos/login-bg-user.jpg',
    topBadge: 'User Portal',
    headlineWhite: 'Welcome Back,',
    headlineAccent: 'Citizen',
    accentFirst: false,
    subtext: 'Report neighbourhood problems and track your complaints.',
    cardTitlePrefix: 'Welcome Back, ',
    cardTitleAccent: 'Citizen',
    cardAccentFirst: false,
    cardSubtitle: 'Sign in to report and track your complaints',
    loginPlaceholder: 'Phone Number or Email',
    ShieldIcon: Users,
    features: [
      { icon: AlertTriangle, label: 'Report Issues' },
      { icon: MapPin, label: 'Track Complaints' },
      { icon: Users, label: 'Build a Better Community' },
    ],
  },
  admin: {
    bgImage: '/photos/login-bg-admin.jpg',
    topBadge: 'Admin Portal',
    headlineWhite: 'Login',
    headlineAccent: 'Admin',
    accentFirst: true,
    subtext: 'Verify reports, manage priorities, and oversee neighbourhood safety.',
    cardTitlePrefix: ' Login',
    cardTitleAccent: 'Admin',
    cardAccentFirst: true,
    cardSubtitle: 'Sign in to access the administration dashboard',
    loginPlaceholder: 'Admin Email or Phone',
    ShieldIcon: UserCog,
    features: [
      { icon: FileCheck, label: 'Verify Reports' },
      { icon: ClipboardList, label: 'Manage Priorities' },
      { icon: Users, label: 'Assign Teams' },
    ],
  },
  management: {
    bgImage: '/photos/login-bg-management.jpg',
    topBadge: 'Management Portal',
    headlineWhite: 'Management Team',
    headlineAccent: 'Login',
    accentFirst: false,
    subtext: 'View assigned tasks, complete work, and upload completion photos.',
    cardTitlePrefix: 'Management Team ',
    cardTitleAccent: 'Login',
    cardAccentFirst: false,
    cardSubtitle: 'Sign in to access your assigned tasks',
    loginPlaceholder: 'Employee Email or Phone',
    ShieldIcon: HardHat,
    features: [
      { icon: ClipboardCheck, label: 'View Tasks' },
      { icon: Camera, label: 'Upload Completion Photos' },
      { icon: TrendingUp, label: 'Improve Neighbourhood' },
    ],
  },
};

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

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Silently wake up Render free-tier backend while user types credentials
  useEffect(() => {
    warmupBackend();
  }, []);

  if (user && !targetPanel) {
    return <Navigate to="/" replace />;
  }

  const canRegister = ACTIVE_PANEL.key === 'user';
  const theme = PORTAL_THEME[ACTIVE_PANEL.key] || PORTAL_THEME.user;
  const ShieldEmblemIcon = theme.ShieldIcon;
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
    <div
      className="scenic-login-page"
      style={{ backgroundImage: `url(${theme.bgImage})` }}
    >
      {/* Atmospheric overlays + top-right & bottom green curved waves */}
      <div className="scenic-overlay" />
      <div className="scenic-top-right-curve" />
      <svg
        className="scenic-bottom-wave"
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="#15803d"
          fillOpacity="0.55"
          d="M0,96 C320,160 620,20 980,88 C1200,130 1350,110 1440,80 L1440,160 L0,160 Z"
        />
        <path
          fill="#14532d"
          d="M0,118 C360,55 720,158 1120,98 C1280,74 1380,90 1440,104 L1440,160 L0,160 Z"
        />
      </svg>

      {/* Top Header Row inside full-bleed scenic hero */}
      <header className="scenic-header page-enter">
        <div className="scenic-brand">
          <img src="/photos/logo.png" alt="SafeHood" className="scenic-brand-logo" />
          <div>
            <div className="scenic-brand-name">SafeHood</div>
            <div className="scenic-brand-tag">
              Neighbourhood Safety Audit and Improvement Tracker
            </div>
          </div>
        </div>

        <div className="scenic-header-right">
          {canRegister ? (
            mode === 'login' ? (
              <>
                <span className="scenic-top-prompt">Don&apos;t have an account?</span>
                <button
                  type="button"
                  className="scenic-top-pill-btn"
                  onClick={() => switchMode('register')}
                >
                  Register <ArrowRight size={14} />
                </button>
              </>
            ) : (
              <>
                <span className="scenic-top-prompt">Already registered?</span>
                <button
                  type="button"
                  className="scenic-top-pill-btn"
                  onClick={() => switchMode('login')}
                >
                  Log In <ArrowRight size={14} />
                </button>
              </>
            )
          ) : (
            <span className="scenic-top-pill-static">{theme.topBadge}</span>
          )}
        </div>
      </header>

      {/* Main Split Content */}
      <main className="scenic-main page-enter">
        {/* Left Hero Column */}
        <div className="scenic-hero-left">
          {/* Translucent Shield Emblem */}
          <div className="scenic-shield-badge" aria-hidden="true">
            <svg viewBox="0 0 100 112" className="scenic-shield-svg">
              <path
                d="M50 4 C28 4 8 15 8 22 C8 62 24 89 50 108 C76 89 92 62 92 22 C92 15 72 4 50 4 Z"
                fill="rgba(255,255,255,0.22)"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="2.5"
              />
            </svg>
            <ShieldEmblemIcon size={34} className="scenic-shield-icon" />
          </div>

          <h1 className="scenic-headline">
            {theme.accentFirst ? (
              <>
                <span className="scenic-accent">{theme.headlineAccent}</span>{' '}
                {theme.headlineWhite}
              </>
            ) : (
              <>
                {theme.headlineWhite}
                <br />
                <span className="scenic-accent">{theme.headlineAccent}</span>
              </>
            )}
          </h1>

          <p className="scenic-subtext">{theme.subtext}</p>

          <div className="scenic-features-row">
            {theme.features.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div key={feat.label} className="scenic-feature-item">
                  {idx > 0 && <span className="scenic-feature-divider" />}
                  <div className="scenic-feature-inner">
                    <Icon size={22} />
                    <span>{feat.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Floating White Card */}
        <div className="scenic-card-wrap">
          <div className="scenic-auth-card">
            <div className="scenic-card-logo-box">
              <img src="/photos/logo.png" alt="SafeHood" />
              <span>SafeHood</span>
            </div>

            {mode === 'login' && (
              <>
                <h2 className="scenic-card-title">
                  {theme.cardAccentFirst ? (
                    <>
                      <span className="scenic-card-accent">{theme.cardTitleAccent}</span>
                      {theme.cardTitlePrefix}
                    </>
                  ) : (
                    <>
                      {theme.cardTitlePrefix}
                      <span className="scenic-card-accent">{theme.cardTitleAccent}</span>
                    </>
                  )}
                </h2>
                <p className="scenic-card-subtitle">{theme.cardSubtitle}</p>

                {error && <div className="alert alert-error">{error}</div>}
                {success && <div className="alert alert-success">{success}</div>}

                <form onSubmit={handleLogin}>
                  <div className="scenic-input-group">
                    <Mail size={17} className="scenic-input-icon" />
                    <input
                      id="login-id"
                      type="text"
                      className="scenic-input"
                      placeholder={theme.loginPlaceholder}
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                    />
                  </div>

                  <div className="scenic-input-group">
                    <Lock size={17} className="scenic-input-icon" />
                    <input
                      id="login-pwd"
                      type={showPwd ? 'text' : 'password'}
                      className="scenic-input has-right-icon"
                      placeholder="Password"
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
                      {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  <div className="scenic-forgot-row">
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={() => switchMode('forgot')}
                    >
                      Forgot Password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-full btn-shine scenic-submit-btn"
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
                <h2 className="scenic-card-title">
                  Create <span className="scenic-card-accent">Account</span>
                </h2>
                <p className="scenic-card-subtitle">
                  Register once to report and track neighbourhood issues
                </p>

                {error && <div className="alert alert-error">{error}</div>}

                <form onSubmit={handleRegister}>
                  <div className="scenic-input-group">
                    <User size={17} className="scenic-input-icon" />
                    <input
                      id="reg-name"
                      type="text"
                      className="scenic-input"
                      placeholder="Full Name"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="scenic-input-group">
                    <Phone size={17} className="scenic-input-icon" />
                    <input
                      id="reg-phone"
                      type="tel"
                      className="scenic-input"
                      placeholder="Phone Number (10 digits)"
                      autoComplete="tel"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                      required
                    />
                  </div>

                  <div className="scenic-input-group">
                    <Mail size={17} className="scenic-input-icon" />
                    <input
                      id="reg-email"
                      type="email"
                      className="scenic-input"
                      placeholder="Email Address"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="scenic-input-group" style={{ marginBottom: password ? '6px' : '12px' }}>
                    <Lock size={17} className="scenic-input-icon" />
                    <input
                      id="reg-pwd"
                      type={showPwd ? 'text' : 'password'}
                      className="scenic-input has-right-icon"
                      placeholder="Password (min. 6 characters)"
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
                      {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  {password && (
                    <div className="strength-meter" style={{ marginBottom: '12px' }}>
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

                  <div className="scenic-input-group">
                    <Lock size={17} className="scenic-input-icon" />
                    <input
                      id="reg-confirm"
                      type={showPwd ? 'text' : 'password'}
                      className="scenic-input"
                      placeholder="Confirm Password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-full btn-shine scenic-submit-btn"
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
                <h2 className="scenic-card-title">
                  Reset <span className="scenic-card-accent">Password</span>
                </h2>
                <p className="scenic-card-subtitle">
                  Enter your registered phone number or email
                </p>

                {error && <div className="alert alert-error">{error}</div>}
                {success && <div className="alert alert-success">{success}</div>}

                <form onSubmit={handleForgot}>
                  <div className="scenic-input-group">
                    <Mail size={17} className="scenic-input-icon" />
                    <input
                      id="fp-id"
                      type="text"
                      className="scenic-input"
                      placeholder="Registered Phone or Email"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                    />
                  </div>

                  <div className="scenic-input-group">
                    <Lock size={17} className="scenic-input-icon" />
                    <input
                      id="fp-pwd"
                      type={showPwd ? 'text' : 'password'}
                      className="scenic-input has-right-icon"
                      placeholder="New Password (min. 6 characters)"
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
                      {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  <div className="scenic-input-group">
                    <Lock size={17} className="scenic-input-icon" />
                    <input
                      id="fp-confirm"
                      type={showPwd ? 'text' : 'password'}
                      className="scenic-input"
                      placeholder="Confirm New Password"
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-full btn-shine scenic-submit-btn"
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
      </main>
    </div>
  );
}

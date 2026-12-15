import React, { useState } from 'react';
import type { User, LoginCredentials, RegisterData } from '../../types/auth';
import { authApi } from '../../services/authApi';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onLoginSuccess: (user: User) => void;
  onLogoutSuccess: () => void;
  onOpenProfile?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onLoginSuccess,
  onLogoutSuccess,
  onOpenProfile
}) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');

  // Form states
  const [loginForm, setLoginForm] = useState<LoginCredentials>({
    usernameOrEmail: '',
    password: '',
    rememberMe: true
  });

  const [registerForm, setRegisterForm] = useState<RegisterData & { confirmPassword: string }>({
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!loginForm.usernameOrEmail.trim()) {
      setError('Please enter your username or email address.');
      return;
    }
    if (!loginForm.password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const user = await authApi.login(loginForm);
      onLoginSuccess(user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (registerForm.username.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!registerForm.email.includes('@')) {
      setError('Please provide a valid email address.');
      return;
    }
    if (registerForm.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (registerForm.password !== registerForm.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await authApi.register({
        username: registerForm.username.trim(),
        email: registerForm.email.trim(),
        password: registerForm.password
      });
      setSuccessMsg('Account created successfully! You can now log in.');
      setTab('login');
      setLoginForm(prev => ({ ...prev, usernameOrEmail: registerForm.username, password: '' }));
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await authApi.logout();
      onLogoutSuccess();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="poke-modal-overlay" onClick={onClose} style={{ zIndex: 3000 }}>
      <div 
        className="poke-modal" 
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '440px', padding: '1.75rem', overflow: 'hidden' }}
      >
        <button className="poke-modal-close" onClick={onClose} aria-label="Close modal">&times;</button>

        {/* LOGGED IN VIEW */}
        {currentUser ? (
          <div>
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <div style={{
                width: '68px',
                height: '68px',
                borderRadius: '50%',
                backgroundColor: currentUser.role === 'Admin' ? 'var(--accent-light)' : 'var(--info-bg)',
                color: currentUser.role === 'Admin' ? 'var(--accent-primary)' : 'var(--info-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.75rem',
                fontWeight: 800,
                margin: '0 auto 1rem'
              }}>
                {currentUser.username[0]?.toUpperCase() || 'U'}
              </div>
              <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
                {currentUser.username}
              </h2>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {currentUser.email}
              </div>
            </div>

            {/* Profile details */}
            <div style={{
              backgroundColor: 'var(--well-bg)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              padding: '1rem',
              marginBottom: '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Role Permissions:</span>
                <span style={{
                  padding: '2px 10px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  backgroundColor: currentUser.role === 'Admin' ? 'var(--accent-light)' : 'var(--info-bg)',
                  color: currentUser.role === 'Admin' ? 'var(--accent-primary)' : 'var(--info-border)'
                }}>
                  {currentUser.role === 'Admin' ? '★ Administrator' : 'Trainer Member'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Security Token:</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  HttpOnly Secure Cookie
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Admin Portal:</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: currentUser.role === 'Admin' ? '#10B981' : 'var(--text-muted)' }}>
                  {currentUser.role === 'Admin' ? 'Full Access Granted' : 'Restricted (Admin Only)'}
                </span>
              </div>
            </div>

            {onOpenProfile && (
              <button
                type="button"
                className="poke-btn poke-btn-primary"
                onClick={() => {
                  onClose();
                  onOpenProfile();
                }}
                style={{
                  width: '100%',
                  fontWeight: 800,
                  padding: '0.75rem',
                  marginBottom: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
                </svg>
                <span>Trainer Profile & Security</span>
              </button>
            )}

            <button
              type="button"
              className="poke-btn"
              onClick={handleLogout}
              disabled={loading}
              style={{
                width: '100%',
                backgroundColor: 'var(--weakness-bg)',
                color: 'var(--weakness-text)',
                borderColor: 'var(--weakness-border)',
                fontWeight: 700,
                padding: '0.75rem'
              }}
            >
              {loading ? 'Signing out...' : 'Sign Out of Account'}
            </button>
          </div>
        ) : (
          /* LOGIN / REGISTER FORM */
          <div>
            <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)' }}>
                {tab === 'login' ? 'Account Authentication' : 'Create Trainer Account'}
              </h2>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {tab === 'login' 
                  ? 'Sign in to access store management or trainer profile.' 
                  : 'Join PokémonLife to personalize your experience.'}
              </p>
            </div>

            {/* Tab switchers */}
            <div style={{
              display: 'flex',
              backgroundColor: 'var(--well-bg)',
              borderRadius: 'var(--radius-sm)',
              padding: '3px',
              marginBottom: '1.25rem'
            }}>
              <button
                type="button"
                style={{
                  flex: 1,
                  padding: '6px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: tab === 'login' ? 'var(--card-bg)' : 'transparent',
                  color: tab === 'login' ? 'var(--text-main)' : 'var(--text-secondary)',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  boxShadow: tab === 'login' ? 'var(--shadow-subtle)' : 'none',
                  transition: 'all 0.15s ease'
                }}
                onClick={() => { setTab('login'); setError(null); }}
              >
                Sign In
              </button>
              <button
                type="button"
                style={{
                  flex: 1,
                  padding: '6px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: tab === 'register' ? 'var(--card-bg)' : 'transparent',
                  color: tab === 'register' ? 'var(--text-main)' : 'var(--text-secondary)',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  boxShadow: tab === 'register' ? 'var(--shadow-subtle)' : 'none',
                  transition: 'all 0.15s ease'
                }}
                onClick={() => { setTab('register'); setError(null); }}
              >
                Create Account
              </button>
            </div>

            {/* Error Message */}
            {error && (
              <div style={{
                backgroundColor: 'var(--weakness-bg)',
                border: '1px solid var(--weakness-border)',
                color: 'var(--weakness-text)',
                padding: '0.65rem 0.85rem',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '1rem',
                fontSize: '0.82rem',
                fontWeight: 600
              }}>
                {error}
              </div>
            )}

            {/* Success Message */}
            {successMsg && (
              <div style={{
                backgroundColor: 'var(--strength-bg)',
                border: '1px solid var(--strength-border)',
                color: 'var(--strength-text)',
                padding: '0.65rem 0.85rem',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '1rem',
                fontSize: '0.82rem',
                fontWeight: 600
              }}>
                {successMsg}
              </div>
            )}

            {/* TAB: LOGIN */}
            {tab === 'login' && (
              <form onSubmit={handleLoginSubmit}>
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                    Username or Email
                  </label>
                  <input
                    type="text"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    placeholder="e.g. admin or trainer@mail.com"
                    value={loginForm.usernameOrEmail}
                    onChange={e => setLoginForm({ ...loginForm, usernameOrEmail: e.target.value })}
                    autoFocus
                  />
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600 }}
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    placeholder="Enter account password"
                    value={loginForm.password}
                    onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={loginForm.rememberMe}
                      onChange={e => setLoginForm({ ...loginForm, rememberMe: e.target.checked })}
                      style={{ accentColor: 'var(--accent-primary)' }}
                    />
                    Remember session (14 days)
                  </label>
                </div>

                <button
                  type="submit"
                  className="poke-btn poke-btn-primary"
                  disabled={loading}
                  style={{ width: '100%', padding: '0.8rem', fontWeight: 800 }}
                >
                  {loading ? 'Authenticating...' : 'Sign In'}
                </button>
              </form>
            )}

            {/* TAB: REGISTER */}
            {tab === 'register' && (
              <form onSubmit={handleRegisterSubmit}>
                <div style={{ marginBottom: '0.85rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                    Username
                  </label>
                  <input
                    type="text"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    placeholder="Choose a trainer nickname"
                    value={registerForm.username}
                    onChange={e => setRegisterForm({ ...registerForm, username: e.target.value })}
                  />
                </div>

                <div style={{ marginBottom: '0.85rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                    Email Address
                  </label>
                  <input
                    type="email"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    placeholder="trainer@pokemonlife.local"
                    value={registerForm.email}
                    onChange={e => setRegisterForm({ ...registerForm, email: e.target.value })}
                  />
                </div>

                <div style={{ marginBottom: '0.85rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                    Password (min 6 chars)
                  </label>
                  <input
                    type="password"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    placeholder="Enter a strong password"
                    value={registerForm.password}
                    onChange={e => setRegisterForm({ ...registerForm, password: e.target.value })}
                  />
                </div>

                <div style={{ marginBottom: '1.25rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    placeholder="Re-type your password"
                    value={registerForm.confirmPassword}
                    onChange={e => setRegisterForm({ ...registerForm, confirmPassword: e.target.value })}
                  />
                </div>

                <button
                  type="submit"
                  className="poke-btn poke-btn-primary"
                  disabled={loading}
                  style={{ width: '100%', padding: '0.8rem', fontWeight: 800 }}
                >
                  {loading ? 'Creating Account...' : 'Register Account'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

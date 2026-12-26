import React, { useState, useEffect } from 'react';
import type { UserProfile, UpdateProfileData, ChangePasswordData } from '../../types/account';
import type { Product } from '../../types/product';
import { accountApi } from '../../services/accountApi';
import type { User } from '../../types/auth';
import { MyCustomCardsSection } from '../cards/MyCustomCardsSection';
import { AddressBookSection } from './AddressBookSection';

interface ProfilePageProps {
  currentUser: User | null;
  onNavigateTab: (tab: 'data' | 'build' | 'products' | 'manage-products' | 'my-orders') => void;
  onLogout: () => void;
  onOpenSignIn?: () => void;
  onAddCustomPrintToCart?: (
    product: Product,
    qty: number,
    selectedSize?: string,
    customOptions?: { customCardId?: number; customFinish?: string }
  ) => Promise<boolean>;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  currentUser,
  onNavigateTab,
  onLogout,
  onOpenSignIn,
  onAddCustomPrintToCart
}) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Edit Profile Form
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [email, setEmail] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Change Password Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Load Profile from backend API
  const loadProfile = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await accountApi.getProfile();
      setProfile(data);
      setDisplayName(data.displayName || '');
      setBio(data.bio || '');
      setEmail(data.email || '');
    } catch (err: any) {
      setFetchError(err.message || 'Failed to load profile. Please make sure you are logged in.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [currentUser]);

  // Handle Profile Update
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (!email.trim() || !email.includes('@')) {
      setProfileError('Please provide a valid email address.');
      return;
    }

    setSavingProfile(true);
    try {
      const updateData: UpdateProfileData = {
        displayName: displayName.trim() || null,
        bio: bio.trim() || null,
        email: email.trim().toLowerCase()
      };
      const updated = await accountApi.updateProfile(updateData);
      setProfile(updated);
      setProfileSuccess('Profile updated successfully!');
      setTimeout(() => setProfileSuccess(null), 4000);
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  // Password Requirements Check
  const hasMinLength = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasLower = /[a-z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const hasSpecial = /[!@#$%^&*()_+=\[{\]};:<>|./?,-]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const isNewPasswordValid = hasMinLength && hasUpper && hasLower && hasNumber && hasSpecial && passwordsMatch;

  // Handle Password Change
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Current password is required.');
      return;
    }

    if (!isNewPasswordValid) {
      setPasswordError('New password does not meet the security policy requirements.');
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError('New password must be different from your current password.');
      return;
    }

    setSavingPassword(true);
    try {
      const data: ChangePasswordData = {
        currentPassword,
        newPassword,
        confirmPassword
      };
      const res = await accountApi.changePassword(data);
      setPasswordSuccess(res.message || 'Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(null), 6000);
    } catch (err: any) {
      setPasswordError(err.message || 'Failed to change password. Please check your current password.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
        <div className="poke-spinner" style={{ margin: '0 auto 1.5rem', width: '40px', height: '40px', border: '4px solid var(--border-color)', borderTopColor: 'var(--accent-primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <h3 style={{ color: 'var(--text-main)', margin: '0 0 0.5rem' }}>Loading Trainer Profile...</h3>
        <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.9rem' }}>Connecting to secure account database</p>
      </div>
    );
  }

  if (fetchError || !profile) {
    return (
      <div style={{ maxWidth: '600px', margin: '3rem auto', padding: '2rem', backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', textAlign: 'center' }}>
        <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', fontSize: '1.5rem', fontWeight: 800 }}>!</div>
        <h2 style={{ color: 'var(--text-main)', margin: '0 0 0.5rem' }}>Authentication Required</h2>
        <p style={{ color: 'var(--text-secondary)', margin: '0 0 1.5rem' }}>{fetchError || 'You must be signed in to view and manage your profile.'}</p>
        <button className="poke-btn poke-btn-primary" onClick={() => onNavigateTab('products')}>
          Return to Pokémon Products
        </button>
      </div>
    );
  }

  const formattedCreated = new Date(profile.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const formattedLastLogin = profile.lastLoginAt
    ? new Date(profile.lastLoginAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
    : 'Active now';

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', paddingBottom: '3rem' }}>
      {/* Navigation Breadcrumb */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          <button
            type="button"
            onClick={() => onNavigateTab('products')}
            style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', padding: 0, fontWeight: 700 }}
          >
            ← Store & Products
          </button>
          <span>/</span>
          <span style={{ color: 'var(--text-main)', fontWeight: 700 }}>Trainer Profile</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            type="button"
            className="poke-btn poke-btn-secondary"
            onClick={() => onNavigateTab('my-orders')}
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.9rem' }}
          >
            📦 Đơn hàng của tôi
          </button>
          <button
            type="button"
            className="poke-btn poke-btn-secondary"
            onClick={onLogout}
            style={{ fontSize: '0.85rem', padding: '0.4rem 0.9rem', color: 'var(--accent-primary)' }}
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Profile Header Banner */}
      <div style={{
        backgroundColor: 'var(--card-bg)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-color)',
        padding: '2rem',
        marginBottom: '2rem',
        boxShadow: 'var(--shadow-card)',
        display: 'flex',
        alignItems: 'center',
        gap: '1.75rem',
        flexWrap: 'wrap'
      }}>
        {/* Avatar */}
        <div style={{
          width: '84px',
          height: '84px',
          borderRadius: '50%',
          backgroundColor: profile.role === 'Admin' ? 'var(--accent-light)' : 'var(--info-bg)',
          color: profile.role === 'Admin' ? 'var(--accent-primary)' : 'var(--info-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '2.5rem',
          fontWeight: 800,
          border: '3px solid var(--border-color)',
          flexShrink: 0
        }}>
          {profile.displayName ? profile.displayName[0].toUpperCase() : profile.username[0].toUpperCase()}
        </div>

        {/* User Details */}
        <div style={{ flex: 1, minWidth: '260px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
            <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {profile.displayName || profile.username}
            </h1>
            <span style={{
              padding: '3px 10px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.78rem',
              fontWeight: 800,
              backgroundColor: profile.role === 'Admin' ? 'var(--accent-light)' : 'var(--info-bg)',
              color: profile.role === 'Admin' ? 'var(--accent-primary)' : 'var(--info-border)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              {profile.role === 'Admin' ? '★ Administrator' : 'Trainer Member'}
            </span>
          </div>

          <div style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
            @{profile.username} &bull; {profile.email}
          </div>

          {profile.bio && (
            <p style={{ margin: '0.5rem 0 0', fontSize: '0.92rem', color: 'var(--text-main)', fontStyle: 'italic', maxWidth: '650px' }}>
              &ldquo;{profile.bio}&rdquo;
            </p>
          )}

          <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
            <span>Joined: {formattedCreated}</span>
            <span>Last Activity: {formattedLastLogin}</span>
            <span>Auth: HttpOnly Cookie</span>
          </div>
        </div>
      </div>

      {/* Main Grid: 2 Columns */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '2rem' }}>
        
        {/* ===================================================================
            SECTION 1: EDIT PROFILE INFORMATION
            =================================================================== */}
        <div style={{
          backgroundColor: 'var(--card-bg)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-color)',
          padding: '1.75rem',
          boxShadow: 'var(--shadow-card)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-primary)" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
            </svg>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Personal Information
            </h2>
          </div>

          {profileSuccess && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--strength-bg)', border: '1px solid var(--strength-border)', color: 'var(--strength-text)', marginBottom: '1.25rem', fontSize: '0.88rem', fontWeight: 600 }}>
              ✓ {profileSuccess}
            </div>
          )}

          {profileError && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--weakness-bg)', border: '1px solid var(--weakness-border)', color: 'var(--weakness-text)', marginBottom: '1.25rem', fontSize: '0.88rem', fontWeight: 600 }}>
              ⚠ {profileError}
            </div>
          )}

          <form onSubmit={handleProfileSubmit}>
            {/* Read-Only Username */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Trainer Handle (Username)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  value={profile.username}
                  disabled
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--well-bg)',
                    color: 'var(--text-muted)',
                    fontSize: '0.92rem',
                    cursor: 'not-allowed'
                  }}
                />
                <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Locked
                </span>
              </div>
              <small style={{ display: 'block', marginTop: '0.25rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Trainer username is permanent and cannot be modified.
              </small>
            </div>

            {/* Read-Only Role */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Account Role & Permissions
              </label>
              <div style={{
                padding: '0.65rem 0.85rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--well-bg)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                  {profile.role === 'Admin' ? 'Administrator' : 'Standard Trainer'}
                </span>
                <span style={{
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  backgroundColor: profile.role === 'Admin' ? 'var(--accent-light)' : 'var(--info-bg)',
                  color: profile.role === 'Admin' ? 'var(--accent-primary)' : 'var(--info-border)'
                }}>
                  Fixed Policy
                </span>
              </div>
              <small style={{ display: 'block', marginTop: '0.25rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Roles are controlled by server authorization policies and cannot be self-modified.
              </small>
            </div>

            {/* Display Name */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Display Name (Nickname)
              </label>
              <input
                type="text"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                maxLength={100}
                placeholder="e.g. Ash Ketchum"
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--card-bg)',
                  color: 'var(--text-main)',
                  fontSize: '0.92rem'
                }}
              />
            </div>

            {/* Email Address */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="your.email@pokemonlife.local"
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--card-bg)',
                  color: 'var(--text-main)',
                  fontSize: '0.92rem'
                }}
              />
            </div>

            {/* Bio */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Trainer Bio & Description
              </label>
              <textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Write a short motto or describe your Pokémon journey..."
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--card-bg)',
                  color: 'var(--text-main)',
                  fontSize: '0.92rem',
                  resize: 'vertical'
                }}
              />
              <div style={{ textAlign: 'right', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {bio.length} / 500 characters
              </div>
            </div>

            <button
              type="submit"
              className="poke-btn poke-btn-primary"
              disabled={savingProfile}
              style={{ width: '100%', padding: '0.75rem', fontWeight: 800 }}
            >
              {savingProfile ? 'Saving Changes...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>

        {/* ===================================================================
            SECTION 2: CHANGE PASSWORD & CREDENTIALS
            =================================================================== */}
        <div style={{
          backgroundColor: 'var(--card-bg)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-color)',
          padding: '1.75rem',
          boxShadow: 'var(--shadow-card)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-primary)" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Change Password
            </h2>
          </div>

          {passwordSuccess && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--strength-bg)', border: '1px solid var(--strength-border)', color: 'var(--strength-text)', marginBottom: '1.25rem', fontSize: '0.88rem', fontWeight: 600 }}>
              ✓ {passwordSuccess}
            </div>
          )}

          {passwordError && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--weakness-bg)', border: '1px solid var(--weakness-border)', color: 'var(--weakness-text)', marginBottom: '1.25rem', fontSize: '0.88rem', fontWeight: 600 }}>
              ⚠ {passwordError}
            </div>
          )}

          <form onSubmit={handlePasswordSubmit}>
            {/* Current Password */}
            <div style={{ marginBottom: '1.15rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Current Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  required
                  placeholder="Enter your current password"
                  style={{
                    width: '100%',
                    padding: '0.65rem 2.5rem 0.65rem 0.85rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--card-bg)',
                    color: 'var(--text-main)',
                    fontSize: '0.92rem'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 600
                  }}
                >
                  {showCurrent ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div style={{ marginBottom: '1.15rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                New Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  required
                  placeholder="At least 8 chars with upper, number, symbol"
                  style={{
                    width: '100%',
                    padding: '0.65rem 2.5rem 0.65rem 0.85rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--card-bg)',
                    color: 'var(--text-main)',
                    fontSize: '0.92rem'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 600
                  }}
                >
                  {showNew ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {/* Password Policy Checklist */}
            <div style={{
              backgroundColor: 'var(--well-bg)',
              borderRadius: 'var(--radius-md)',
              padding: '0.75rem 1rem',
              marginBottom: '1.15rem',
              fontSize: '0.78rem',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.35rem'
            }}>
              <span style={{ color: hasMinLength ? 'var(--strength-border)' : 'var(--text-muted)', fontWeight: hasMinLength ? 700 : 500 }}>
                {hasMinLength ? '✓' : '○'} Min 8 characters
              </span>
              <span style={{ color: hasUpper ? 'var(--strength-border)' : 'var(--text-muted)', fontWeight: hasUpper ? 700 : 500 }}>
                {hasUpper ? '✓' : '○'} 1 Uppercase (A-Z)
              </span>
              <span style={{ color: hasLower ? 'var(--strength-border)' : 'var(--text-muted)', fontWeight: hasLower ? 700 : 500 }}>
                {hasLower ? '✓' : '○'} 1 Lowercase (a-z)
              </span>
              <span style={{ color: hasNumber ? 'var(--strength-border)' : 'var(--text-muted)', fontWeight: hasNumber ? 700 : 500 }}>
                {hasNumber ? '✓' : '○'} 1 Number (0-9)
              </span>
              <span style={{ color: hasSpecial ? 'var(--strength-border)' : 'var(--text-muted)', fontWeight: hasSpecial ? 700 : 500 }}>
                {hasSpecial ? '✓' : '○'} 1 Special symbol
              </span>
              <span style={{ color: passwordsMatch ? 'var(--strength-border)' : 'var(--text-muted)', fontWeight: passwordsMatch ? 700 : 500 }}>
                {passwordsMatch ? '✓' : '○'} Matches confirm
              </span>
            </div>

            {/* Confirm New Password */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Confirm New Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                  placeholder="Re-enter your new password"
                  style={{
                    width: '100%',
                    padding: '0.65rem 2.5rem 0.65rem 0.85rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--card-bg)',
                    color: 'var(--text-main)',
                    fontSize: '0.92rem'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 600
                  }}
                >
                  {showConfirm ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="poke-btn poke-btn-primary"
              disabled={savingPassword || !isNewPasswordValid}
              style={{ width: '100%', padding: '0.75rem', fontWeight: 800 }}
            >
              {savingPassword ? 'Updating Password...' : 'Update Password & Refresh Session'}
            </button>
          </form>
        </div>

      </div>

      {/* Saved Custom Card Designs Section */}
      {onAddCustomPrintToCart && (
        <MyCustomCardsSection
          isAuthenticated={Boolean(currentUser)}
          onOpenSignIn={() => (onOpenSignIn ? onOpenSignIn() : onNavigateTab('products'))}
          onAddCustomPrintToCart={onAddCustomPrintToCart}
        />
      )}

      {/* Saved Delivery Address Book */}
      <AddressBookSection isAuthenticated={Boolean(currentUser)} />

      {/* Security Info Card */}
      <div style={{
        marginTop: '2rem',
        backgroundColor: 'var(--card-bg)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-color)',
        padding: '1.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem',
        boxShadow: 'var(--shadow-card)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '50%', backgroundColor: 'var(--strength-bg)', color: 'var(--strength-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', fontWeight: 800 }}>
            🛡
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-main)' }}>
              Active Session Protected by HttpOnly Cookie & SecurityStamp
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Password changes automatically rotate your security stamp, invalidating any old sessions on untrusted devices.
            </div>
          </div>
        </div>

        <button
          type="button"
          className="poke-btn poke-btn-secondary"
          onClick={() => onNavigateTab('products')}
          style={{ fontSize: '0.85rem', fontWeight: 700 }}
        >
          Back to Store
        </button>
      </div>
    </div>
  );
};

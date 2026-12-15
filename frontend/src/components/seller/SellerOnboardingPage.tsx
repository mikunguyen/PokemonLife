import React, { useState, useEffect, useCallback } from 'react';
import type { User } from '../../types/auth';
import type {
  SellerCategory,
  VerificationStatus,
  SellerApplication,
  SellerProfile,
  RiskScoringConfigSummary,
  SubmitSellerApplicationPayload
} from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatVnDateTime } from '../../services/adminOrdersApi';

interface SellerOnboardingPageProps {
  currentUser: User | null;
  onOpenSignIn: () => void;
  onOpenSellerCenter: () => void;
  onSellerStateChanged: () => Promise<void>;
}

const getStatusPillStyle = (status: string): React.CSSProperties => {
  switch (status) {
    case 'Approved':
      return { backgroundColor: 'var(--strength-bg)', color: 'var(--strength-text)', border: '1px solid var(--strength-border)' };
    case 'Rejected':
      return { backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' };
    case 'EnhancedReviewHold':
      return { backgroundColor: 'rgba(245, 158, 11, 0.14)', color: '#B45309', border: '1px solid #F59E0B' };
    case 'NeedsMoreInfo':
      return { backgroundColor: 'var(--info-bg)', color: '#1D4ED8', border: '1px solid var(--info-border)' };
    default:
      return { backgroundColor: 'var(--well-bg)', color: 'var(--text-main)', border: '1px solid var(--border-color)' };
  }
};

export const SellerOnboardingPage: React.FC<SellerOnboardingPageProps> = ({
  currentUser,
  onOpenSignIn,
  onOpenSellerCenter,
  onSellerStateChanged
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<SellerCategory[]>([]);
  const [verification, setVerification] = useState<VerificationStatus | null>(null);
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [applications, setApplications] = useState<SellerApplication[]>([]);
  const [riskConfig, setRiskConfig] = useState<RiskScoringConfigSummary | null>(null);

  // OTP Verification states (Email + Phone)
  const [emailInput, setEmailInput] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [emailDevOtp, setEmailDevOtp] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneDevOtp, setPhoneDevOtp] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState<'email' | 'phone' | null>(null);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  // Application Form states
  const [shopName, setShopName] = useState('');
  const [businessType, setBusinessType] = useState<'Individual' | 'Studio' | 'RegisteredBusiness'>('Individual');
  const [primaryCategory, setPrimaryCategory] = useState('Apparel');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [identityNumber, setIdentityNumber] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [docLabel, setDocLabel] = useState('Seller Portfolio / Ownership Link');
  const [docUrl, setDocUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const showToast = (text: string, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 4500);
  };

  const loadData = useCallback(async () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [cats, myData] = await Promise.all([
        marketplaceApi.getCategories(),
        marketplaceApi.getMyApplications()
      ]);
      setCategories(cats);
      setVerification(myData.verification);
      setSeller(myData.seller);
      setApplications(myData.applications);
      setRiskConfig(myData.riskConfig);

      setEmailInput(prev => prev || myData.verification.email || '');
      setContactEmail(prev => prev || myData.verification.email || '');
      if (myData.verification.phoneNumber) {
        setPhoneInput(prev => prev || myData.verification.phoneNumber || '');
        setContactPhone(prev => prev || myData.verification.phoneNumber || '');
      }

      const needsInfoApp = myData.applications.find(a => a.status === 'NeedsMoreInfo');
      if (needsInfoApp) {
        setShopName(needsInfoApp.shopName);
        setBusinessType((needsInfoApp.businessType as 'Individual' | 'Studio' | 'RegisteredBusiness') || 'Individual');
        setPrimaryCategory(needsInfoApp.primaryCategory);
        setDescription(needsInfoApp.description);
        setContactEmail(needsInfoApp.contactEmail);
        setContactPhone(needsInfoApp.contactPhone);
        setPickupAddress(needsInfoApp.pickupAddress);
        setPortfolioUrl(needsInfoApp.portfolioUrl || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải trạng thái đăng ký Seller.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!currentUser) {
    return (
      <div className="poke-card" style={{ maxWidth: '560px', margin: '3rem auto', padding: '2.5rem', textAlign: 'center', borderRadius: 'var(--radius-lg)' }}>
        <h2 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)' }}>Become a PokémonLife Marketplace Seller</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Sign in with your Trainer account to verify your contact info, apply for a Seller storefront, and pass automated risk screening.
        </p>
        <button type="button" className="poke-btn poke-btn-primary" onClick={onOpenSignIn}>
          Sign In / Register
        </button>
      </div>
    );
  }

  const handleRequestOtp = async (channel: 'Email' | 'Phone') => {
    const target = channel === 'Email' ? emailInput.trim() : phoneInput.trim();
    if (!target) {
      showToast(`Please enter your ${channel.toLowerCase()} first.`, false);
      return;
    }
    setOtpBusy(channel === 'Email' ? 'email' : 'phone');
    try {
      const res = await marketplaceApi.requestVerificationCode(channel, target);
      if (channel === 'Email') setEmailDevOtp(res.devPreviewCode ?? null);
      else setPhoneDevOtp(res.devPreviewCode ?? null);
      showToast(res.message, true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to request verification code.', false);
    } finally {
      setOtpBusy(null);
    }
  };

  const handleConfirmOtp = async (channel: 'Email' | 'Phone') => {
    const target = channel === 'Email' ? emailInput.trim() : phoneInput.trim();
    const code = channel === 'Email' ? emailOtp.trim() : phoneOtp.trim();
    if (!target || !code) {
      showToast('Please enter both target and verification code.', false);
      return;
    }
    setOtpBusy(channel === 'Email' ? 'email' : 'phone');
    try {
      const res = await marketplaceApi.confirmVerificationCode(channel, target, code);
      setVerification(res.verification);
      if (channel === 'Email') {
        setEmailOtp('');
        setEmailDevOtp(null);
        setContactEmail(res.verification.email);
      } else {
        setPhoneOtp('');
        setPhoneDevOtp(null);
        if (res.verification.phoneNumber) setContactPhone(res.verification.phoneNumber);
      }
      showToast(res.message, true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid verification code.', false);
    } finally {
      setOtpBusy(null);
    }
  };

  const activeApplication = applications.find(a => a.status !== 'Rejected');
  const needsMoreInfoApp = applications.find(a => a.status === 'NeedsMoreInfo');
  const showApplicationForm = !seller && (!activeApplication || Boolean(needsMoreInfoApp));

  const handleApplicationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: SubmitSellerApplicationPayload = {
        shopName: shopName.trim(),
        businessType,
        description: description.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        pickupAddress: pickupAddress.trim(),
        primaryCategory,
        identityNumber: identityNumber.trim() || undefined,
        portfolioUrl: portfolioUrl.trim() || undefined,
        taxCode: taxCode.trim() || undefined,
        documents: docUrl.trim()
          ? [{ documentType: 'PortfolioProof', documentLabel: docLabel.trim() || 'Supporting Document', documentUrl: docUrl.trim() }]
          : []
      };

      if (needsMoreInfoApp) {
        await marketplaceApi.resubmitApplication(needsMoreInfoApp.id, payload);
        showToast('Application resubmitted successfully for Admin review!', true);
      } else {
        const res = await marketplaceApi.submitApplication(payload);
        if (res.seller) {
          showToast('Low risk & verified! Your Seller storefront has been auto-approved!', true);
        } else {
          showToast(`Application submitted (${res.application.status}). Risk level: ${res.application.riskLevel}.`, true);
        }
      }

      await loadData();
      await onSellerStateChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit application.', false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {toast && (
        <div style={{
          padding: '0.85rem 1.15rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: toast.ok ? 'var(--strength-bg)' : 'var(--weakness-bg)',
          color: toast.ok ? 'var(--strength-text)' : 'var(--weakness-text)',
          border: `1px solid ${toast.ok ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
          fontWeight: 600
        }}>
          {toast.text}
        </div>
      )}

      {/* Header Banner */}
      <div className="poke-card" style={{ padding: '1.5rem', borderRadius: 'var(--radius-lg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: '6px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.4rem' }}>
            Hybrid Marketplace Onboarding
          </span>
          <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-main)' }}>Seller Registration & Verification</h1>
          <p style={{ margin: '0.3rem 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Deterministic email & phone verification + configurable risk assessment before opening your PokémonLife storefront.
          </p>
        </div>
        {seller?.status === 'Approved' && (
          <button type="button" className="poke-btn poke-btn-primary" onClick={onOpenSellerCenter}>
            Open Seller Center
          </button>
        )}
      </div>

      {loading && <div className="poke-card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading Seller onboarding state...</div>}
      {error && <div className="poke-card" style={{ padding: '1.5rem', color: 'var(--weakness-text)' }}>{error}</div>}

      {!loading && !error && (
        <>
          {/* Step 1: Deterministic Contact Verification */}
          <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
            <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>
              1. Mandatory Contact Verification (No External SMTP/SMS Required)
            </h2>
            <p style={{ margin: '0 0 1rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Low-risk auto-approval requires verified Email, verified Phone, an identity document reference, and account age ≥ {riskConfig?.minimumAccountAgeHoursForAutoApprove ?? 24}h.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1rem' }}>
              {/* Email verification */}
              <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <strong style={{ color: 'var(--text-main)' }}>Email Verification</strong>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', ...(verification?.emailVerified ? getStatusPillStyle('Approved') : getStatusPillStyle('PendingReview')) }}>
                    {verification?.emailVerified ? 'Verified' : 'Unverified'}
                  </span>
                </div>
                <input
                  type="email"
                  className="poke-search-input"
                  style={{ paddingLeft: '0.75rem', marginBottom: '0.5rem' }}
                  value={emailInput}
                  onChange={e => setEmailInput(e.target.value)}
                  placeholder="seller@example.com"
                />
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" disabled={otpBusy === 'email'} onClick={() => void handleRequestOtp('Email')}>
                    {otpBusy === 'email' ? 'Issuing...' : 'Issue Email OTP'}
                  </button>
                  {emailDevOtp && (
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-primary)', alignSelf: 'center' }}>
                      Dev OTP: {emailDevOtp}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    type="text"
                    className="poke-search-input"
                    style={{ paddingLeft: '0.75rem' }}
                    value={emailOtp}
                    onChange={e => setEmailOtp(e.target.value)}
                    placeholder="Enter 6-digit code"
                  />
                  <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={otpBusy === 'email'} onClick={() => void handleConfirmOtp('Email')}>
                    Verify
                  </button>
                </div>
              </div>

              {/* Phone verification */}
              <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <strong style={{ color: 'var(--text-main)' }}>Phone Verification</strong>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', ...(verification?.phoneVerified ? getStatusPillStyle('Approved') : getStatusPillStyle('PendingReview')) }}>
                    {verification?.phoneVerified ? `Verified (${verification.phoneNumber})` : 'Unverified'}
                  </span>
                </div>
                <input
                  type="text"
                  className="poke-search-input"
                  style={{ paddingLeft: '0.75rem', marginBottom: '0.5rem' }}
                  value={phoneInput}
                  onChange={e => setPhoneInput(e.target.value)}
                  placeholder="+84901234567"
                />
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" disabled={otpBusy === 'phone'} onClick={() => void handleRequestOtp('Phone')}>
                    {otpBusy === 'phone' ? 'Issuing...' : 'Issue Phone OTP'}
                  </button>
                  {phoneDevOtp && (
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-primary)', alignSelf: 'center' }}>
                      Dev OTP: {phoneDevOtp}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    type="text"
                    className="poke-search-input"
                    style={{ paddingLeft: '0.75rem' }}
                    value={phoneOtp}
                    onChange={e => setPhoneOtp(e.target.value)}
                    placeholder="Enter 6-digit code"
                  />
                  <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={otpBusy === 'phone'} onClick={() => void handleConfirmOtp('Phone')}>
                    Verify
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Step 2: Application / Resubmit Form */}
          {showApplicationForm && (
            <form className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }} onSubmit={handleApplicationSubmit}>
              <h2 style={{ margin: '0 0 1rem', fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>
                {needsMoreInfoApp ? `2. Update & Resubmit Application #${needsMoreInfoApp.id}` : '2. Seller Storefront Application'}
              </h2>
              {needsMoreInfoApp?.adminNote && (
                <div style={{ padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--info-bg)', border: '1px solid var(--info-border)', marginBottom: '1rem', fontSize: '0.88rem', color: 'var(--text-main)' }}>
                  <strong>Admin Request:</strong> {needsMoreInfoApp.adminNote}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.9rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Shop Name *</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} required minLength={3} value={shopName} onChange={e => setShopName(e.target.value)} placeholder="Kanto Studio Merch" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Business Type *</label>
                  <select className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={businessType} onChange={e => setBusinessType(e.target.value as 'Individual' | 'Studio' | 'RegisteredBusiness')}>
                    <option value="Individual">Individual Creator</option>
                    <option value="Studio">Art / Craft Studio</option>
                    <option value="RegisteredBusiness">Registered Business</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Primary Category *</label>
                  <select className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={primaryCategory} onChange={e => setPrimaryCategory(e.target.value)}>
                    {categories.map(c => <option key={c.slug} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Contact Email *</label>
                  <input type="email" className="poke-search-input" style={{ paddingLeft: '0.75rem' }} required value={contactEmail} onChange={e => setContactEmail(e.target.value)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Contact Phone *</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} required value={contactPhone} onChange={e => setContactPhone(e.target.value)} placeholder="+84901234567" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Government ID / License Number</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={identityNumber} onChange={e => setIdentityNumber(e.target.value)} placeholder="Stored masked + SHA-256 hash only" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Pickup / Dispatch Address *</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} required minLength={10} value={pickupAddress} onChange={e => setPickupAddress(e.target.value)} placeholder="123 Indigo Plateau Ave, Ho Chi Minh City" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Tax Code (Optional)</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={taxCode} onChange={e => setTaxCode(e.target.value)} placeholder="Optional tax reference" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Portfolio / Storefront Proof URL</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={portfolioUrl} onChange={e => setPortfolioUrl(e.target.value)} placeholder="https://example.com/portfolio" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Supporting Document Label & URL</label>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <input className="poke-search-input" style={{ paddingLeft: '0.75rem', flex: 1 }} value={docLabel} onChange={e => setDocLabel(e.target.value)} placeholder="Doc label" />
                    <input className="poke-search-input" style={{ paddingLeft: '0.75rem', flex: 1 }} value={docUrl} onChange={e => setDocUrl(e.target.value)} placeholder="https://..." />
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '0.9rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Shop Description (min 20 chars) *</label>
                <textarea
                  className="poke-search-input"
                  style={{ padding: '0.75rem', minHeight: '90px', resize: 'vertical' }}
                  required
                  minLength={20}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Describe your original merchandise, materials, production quality, and fulfillment process..."
                />
              </div>

              <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="poke-btn poke-btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting...' : (needsMoreInfoApp ? 'Resubmit Updated Application' : 'Submit Seller Application')}
                </button>
              </div>
            </form>
          )}

          {/* Step 3: Applications & Audit Trail */}
          {applications.length > 0 && (
            <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
              <h2 style={{ margin: '0 0 1rem', fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>
                3. Application History & Risk Assessment
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {applications.map(app => (
                  <div key={app.id} style={{ padding: '1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
                      <div>
                        <strong style={{ fontSize: '1.05rem', color: 'var(--text-main)' }}>{app.shopName}</strong>
                        <span style={{ marginLeft: '0.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>/{app.shopSlug}</span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '2px 10px', borderRadius: '999px', ...getStatusPillStyle(app.status) }}>
                          {app.status}
                        </span>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                          Risk: {app.riskLevel} ({app.riskScore})
                        </span>
                      </div>
                    </div>

                    {app.rejectionReason && (
                      <div style={{ padding: '0.6rem 0.8rem', borderRadius: '6px', backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', fontSize: '0.84rem', marginBottom: '0.6rem' }}>
                        <strong>Rejection Reason:</strong> {app.rejectionReason}
                      </div>
                    )}

                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.6rem' }}>
                      <strong>Risk Factors:</strong>{' '}
                      {app.riskFactors.map(f => `${f.label} (${f.scoreImpact > 0 ? '+' + f.scoreImpact : '0'})`).join(' • ')}
                    </div>

                    <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.5rem' }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>Audit Timeline</div>
                      {app.audits.map(au => (
                        <div key={au.id} style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', gap: '0.5rem', padding: '2px 0' }}>
                          <span>• <strong>{au.action}</strong> ({au.newStatus}) — {au.note}</span>
                          <span style={{ whiteSpace: 'nowrap' }}>{formatVnDateTime(au.createdAt)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

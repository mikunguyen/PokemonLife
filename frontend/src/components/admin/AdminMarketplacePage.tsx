import React, { useState, useEffect, useCallback } from 'react';
import type { User } from '../../types/auth';
import type {
  SellerApplication,
  SellerProfile,
  AdminSellerApplicationsListResponse,
  SellerProductItem,
  AdminModerationQueueResponse
} from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatVnDateTime } from '../../services/adminOrdersApi';
import { AdminFinancePanels } from './AdminFinancePanels';
import { AdminQualityPanels } from './AdminQualityPanels';
import { AdminCustomCardsPanel } from './AdminCustomCardsPanel';
import { VoucherManagementPanel } from './VoucherManagementPanel';

interface AdminMarketplacePageProps {
  currentUser: User | null;
  onNavigateToStore: () => void;
  onOpenSignIn: () => void;
}

export const AdminMarketplacePage: React.FC<AdminMarketplacePageProps> = ({
  currentUser,
  onNavigateToStore,
  onOpenSignIn
}) => {
  const [subTab, setSubTab] = useState<'applications' | 'sellers' | 'products' | 'commission' | 'reconciliation' | 'payouts' | 'reports' | 'violations' | 'custom-cards' | 'vouchers'>('applications');

  // Applications state
  const [appsData, setAppsData] = useState<AdminSellerApplicationsListResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [riskFilter, setRiskFilter] = useState('All');
  const [appSearch, setAppSearch] = useState('');
  const [appsLoading, setAppsLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState<SellerApplication | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Sellers state
  const [sellers, setSellers] = useState<SellerProfile[]>([]);
  const [sellerStatusFilter, setSellerStatusFilter] = useState('All');
  const [sellerSearch, setSellerSearch] = useState('');
  const [sellersLoading, setSellersLoading] = useState(false);
  const [statusModalSeller, setStatusModalSeller] = useState<{ seller: SellerProfile; nextStatus: 'Approved' | 'Suspended' | 'Banned' } | null>(null);
  const [statusReason, setStatusReason] = useState('');
  const [statusBusy, setStatusBusy] = useState(false);

  // Product Moderation state
  const [modQueue, setModQueue] = useState<AdminModerationQueueResponse | null>(null);
  const [productStatusFilter, setProductStatusFilter] = useState('Pending');
  const [productSearch, setProductSearch] = useState('');
  const [productsLoading, setProductsLoading] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<SellerProductItem | null>(null);
  const [modReason, setModReason] = useState('');
  const [modNote, setModNote] = useState('');
  const [modBusy, setModBusy] = useState(false);

  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  const showToast = useCallback((text: string, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadApplications = useCallback(async () => {
    if (currentUser?.role !== 'Admin') return;
    setAppsLoading(true);
    try {
      const res = await marketplaceApi.adminGetApplications({
        status: statusFilter,
        riskLevel: riskFilter,
        search: appSearch,
        pageSize: 30
      });
      setAppsData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load applications.', false);
    } finally {
      setAppsLoading(false);
    }
  }, [currentUser, statusFilter, riskFilter, appSearch, showToast]);

  const loadSellers = useCallback(async () => {
    if (currentUser?.role !== 'Admin') return;
    setSellersLoading(true);
    try {
      const res = await marketplaceApi.adminGetSellers({
        status: sellerStatusFilter,
        search: sellerSearch,
        pageSize: 30
      });
      setSellers(res.sellers);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load sellers.', false);
    } finally {
      setSellersLoading(false);
    }
  }, [currentUser, sellerStatusFilter, sellerSearch, showToast]);

  const loadModerationQueue = useCallback(async () => {
    if (currentUser?.role !== 'Admin') return;
    setProductsLoading(true);
    try {
      const res = await marketplaceApi.adminGetModerationProducts({
        approvalStatus: productStatusFilter,
        search: productSearch,
        pageSize: 30
      });
      setModQueue(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load product moderation queue.', false);
    } finally {
      setProductsLoading(false);
    }
  }, [currentUser, productStatusFilter, productSearch, showToast]);

  useEffect(() => {
    if (subTab === 'applications') {
      void loadApplications();
    } else if (subTab === 'sellers') {
      void loadSellers();
    } else if (subTab === 'products') {
      void loadModerationQueue();
    }
  }, [subTab, loadApplications, loadSellers, loadModerationQueue]);

  if (currentUser?.role !== 'Admin') {
    return (
      <div className="poke-card" style={{ maxWidth: '520px', margin: '3rem auto', padding: '2.5rem', textAlign: 'center', borderRadius: 'var(--radius-lg)' }}>
        <h2 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)' }}>Administrator Access Required</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Marketplace Seller & Application Governance is restricted to authorized Admins.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button type="button" className="poke-btn poke-btn-secondary" onClick={onNavigateToStore}>Back to Store</button>
          <button type="button" className="poke-btn poke-btn-primary" onClick={onOpenSignIn}>Sign In as Admin</button>
        </div>
      </div>
    );
  }

  const handleReview = async (decision: 'Approve' | 'Reject' | 'RequestMoreInfo') => {
    if (!selectedApp) return;
    setReviewBusy(true);
    try {
      await marketplaceApi.adminReviewApplication(selectedApp.id, decision, {
        note: reviewNote.trim() || undefined,
        rejectionReason: rejectionReason.trim() || undefined
      });
      showToast(`Application #${selectedApp.id} processed (${decision}).`, true);
      setSelectedApp(null);
      setReviewNote('');
      setRejectionReason('');
      await loadApplications();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review decision failed.', false);
    } finally {
      setReviewBusy(false);
    }
  };

  const handleSellerStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalSeller) return;
    setStatusBusy(true);
    try {
      await marketplaceApi.adminUpdateSellerStatus(
        statusModalSeller.seller.id,
        statusModalSeller.nextStatus,
        statusReason.trim() || undefined
      );
      showToast(`Seller '${statusModalSeller.seller.shopName}' updated to ${statusModalSeller.nextStatus}.`, true);
      setStatusModalSeller(null);
      setStatusReason('');
      await loadSellers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update seller status.', false);
    } finally {
      setStatusBusy(false);
    }
  };

  const handleModerateProduct = async (decision: 'Approve' | 'Reject' | 'Suspend' | 'Reinstate') => {
    if (!selectedProduct) return;
    const trimmedReason = modReason.trim();
    if ((decision === 'Reject' || decision === 'Suspend') && trimmedReason.length < 5) {
      showToast(`Please enter a clear reason (at least 5 characters) when choosing ${decision}.`, false);
      return;
    }

    setModBusy(true);
    try {
      await marketplaceApi.adminModerateProduct(selectedProduct.id, decision, {
        reason: trimmedReason || undefined,
        note: modNote.trim() || undefined
      });
      showToast(`Product '${selectedProduct.name}' (${decision}) updated.`, true);
      setSelectedProduct(null);
      setModReason('');
      setModNote('');
      await loadModerationQueue();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Product moderation action failed.', false);
    } finally {
      setModBusy(false);
    }
  };

  const getProductStatusStyle = (status: string): React.CSSProperties => {
    switch (status) {
      case 'Approved':
        return { backgroundColor: 'var(--strength-bg)', color: 'var(--strength-text)', border: '1px solid var(--strength-border)' };
      case 'Pending':
        return { backgroundColor: 'var(--info-bg)', color: '#1D4ED8', border: '1px solid var(--info-border)' };
      case 'Rejected':
      case 'Suspended':
        return { backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' };
      default:
        return { backgroundColor: 'var(--well-bg)', color: 'var(--text-main)', border: '1px solid var(--border-color)' };
    }
  };

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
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

      <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: '6px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.35rem' }}>
            Admin Marketplace Governance
          </span>
          <h1 style={{ margin: 0, fontSize: '1.55rem', fontWeight: 800, color: 'var(--text-main)' }}>Seller Onboarding & Merchant Control</h1>
          {appsData?.riskConfig && (
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Risk Thresholds: Low ≤ {appsData.riskConfig.lowRiskMaxScore} (Auto-approve: {appsData.riskConfig.autoApproveLowRisk ? 'ON' : 'OFF'}) • Medium ≤ {appsData.riskConfig.mediumRiskMaxScore} • High &gt; {appsData.riskConfig.mediumRiskMaxScore}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'applications' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('applications')}>
            Seller Applications ({appsData?.summary.total ?? 0})
          </button>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'sellers' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('sellers')}>
            Seller Management
          </button>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'products' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('products')}>
            Product Moderation ({modQueue?.summary.pending ?? 0})
          </button>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'reconciliation' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('reconciliation')}>
            COD Reconciliation
          </button>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'payouts' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('payouts')}>
            Payouts
          </button>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'commission' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('commission')}>
            Commission Rules
          </button>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'reports' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('reports')}>
            Product Reports
          </button>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'violations' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('violations')}>
            Violations &amp; Appeals
          </button>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'custom-cards' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('custom-cards')}>
            Custom Cards Moderation
          </button>
          <button type="button" className={`poke-btn poke-btn-sm ${subTab === 'vouchers' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setSubTab('vouchers')}>
            🎟️ Vouchers
          </button>
        </div>
      </div>

      {subTab === 'custom-cards' && (
        <AdminCustomCardsPanel onToast={showToast} />
      )}

      {subTab === 'vouchers' && (
        <VoucherManagementPanel mode="admin" onToast={showToast} />
      )}

      {(subTab === 'commission' || subTab === 'reconciliation' || subTab === 'payouts') && (
        <AdminFinancePanels tab={subTab} onToast={showToast} />
      )}

      {(subTab === 'reports' || subTab === 'violations') && (
        <AdminQualityPanels tab={subTab} onToast={showToast} />
      )}

      {subTab === 'applications' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          {appsData?.summary && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
              {[
                { label: 'Pending Review', value: appsData.summary.pendingReview },
                { label: 'Enhanced Hold (High Risk)', value: appsData.summary.enhancedHold },
                { label: 'Needs More Info', value: appsData.summary.needsMoreInfo },
                { label: 'Approved', value: appsData.summary.approved },
                { label: 'Rejected', value: appsData.summary.rejected }
              ].map(card => (
                <div key={card.label} style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700 }}>{card.label}</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>{card.value}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <input
              className="poke-search-input"
              style={{ paddingLeft: '0.75rem', maxWidth: '280px' }}
              placeholder="Search shop, username, email..."
              value={appSearch}
              onChange={e => setAppSearch(e.target.value)}
            />
            <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '190px' }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="PendingReview">PendingReview</option>
              <option value="EnhancedReviewHold">EnhancedReviewHold</option>
              <option value="NeedsMoreInfo">NeedsMoreInfo</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
            <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '160px' }} value={riskFilter} onChange={e => setRiskFilter(e.target.value)}>
              <option value="All">All Risk Levels</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>

          {appsLoading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading applications...</div>
          ) : !appsData || appsData.applications.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No Seller applications match your filters.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.6rem' }}>ID</th>
                    <th style={{ padding: '0.6rem' }}>Shop / Applicant</th>
                    <th style={{ padding: '0.6rem' }}>Verification</th>
                    <th style={{ padding: '0.6rem' }}>Risk</th>
                    <th style={{ padding: '0.6rem' }}>Status</th>
                    <th style={{ padding: '0.6rem' }}>Submitted</th>
                    <th style={{ padding: '0.6rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {appsData.applications.map(app => (
                    <tr key={app.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.6rem', fontWeight: 700 }}>#{app.id}</td>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{app.shopName}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{app.applicantUsername} • {app.contactEmail}</div>
                      </td>
                      <td style={{ padding: '0.6rem', color: 'var(--text-main)' }}>{app.verificationStatus}</td>
                      <td style={{ padding: '0.6rem' }}>
                        <strong style={{ color: app.riskLevel === 'High' ? 'var(--weakness-text)' : app.riskLevel === 'Low' ? 'var(--strength-text)' : '#B45309' }}>
                          {app.riskLevel} ({app.riskScore})
                        </strong>
                      </td>
                      <td style={{ padding: '0.6rem', fontWeight: 700 }}>{app.status}</td>
                      <td style={{ padding: '0.6rem', color: 'var(--text-secondary)' }}>{formatVnDateTime(app.submittedAt)}</td>
                      <td style={{ padding: '0.6rem', textAlign: 'right' }}>
                        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setSelectedApp(app)}>
                          Review / Audits
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'sellers' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <input
              className="poke-search-input"
              style={{ paddingLeft: '0.75rem', maxWidth: '280px' }}
              placeholder="Search shop name, slug, email..."
              value={sellerSearch}
              onChange={e => setSellerSearch(e.target.value)}
            />
            <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '180px' }} value={sellerStatusFilter} onChange={e => setSellerStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Approved">Approved</option>
              <option value="Suspended">Suspended</option>
              <option value="Banned">Banned</option>
            </select>
          </div>

          {sellersLoading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading sellers...</div>
          ) : sellers.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No Sellers found.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.6rem' }}>Shop</th>
                    <th style={{ padding: '0.6rem' }}>Category</th>
                    <th style={{ padding: '0.6rem' }}>Contact</th>
                    <th style={{ padding: '0.6rem' }}>Status</th>
                    <th style={{ padding: '0.6rem' }}>Approved</th>
                    <th style={{ padding: '0.6rem', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sellers.map(s => (
                    <tr key={s.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{s.shopName}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>/{s.slug}</div>
                      </td>
                      <td style={{ padding: '0.6rem' }}>{s.primaryCategory}</td>
                      <td style={{ padding: '0.6rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {s.contactEmail}<br />{s.contactPhone}
                      </td>
                      <td style={{ padding: '0.6rem', fontWeight: 700 }}>{s.status}</td>
                      <td style={{ padding: '0.6rem', color: 'var(--text-secondary)' }}>{formatVnDateTime(s.approvedAt)}</td>
                      <td style={{ padding: '0.6rem', textAlign: 'right', display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
                        {s.status !== 'Approved' && (
                          <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setStatusModalSeller({ seller: s, nextStatus: 'Approved' })}>
                            Reactivate
                          </button>
                        )}
                        {s.status === 'Approved' && (
                          <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setStatusModalSeller({ seller: s, nextStatus: 'Suspended' })}>
                            Suspend
                          </button>
                        )}
                        {s.status !== 'Banned' && (
                          <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" onClick={() => setStatusModalSeller({ seller: s, nextStatus: 'Banned' })}>
                            Ban
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'products' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          {modQueue?.summary && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
              {[
                { label: 'Pending Review', value: modQueue.summary.pending },
                { label: 'Approved Live', value: modQueue.summary.approved },
                { label: 'Rejected', value: modQueue.summary.rejected },
                { label: 'Suspended', value: modQueue.summary.suspended },
                { label: 'Total Marketplace', value: modQueue.summary.total }
              ].map(card => (
                <div key={card.label} style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700 }}>{card.label}</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>{card.value}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <input
              className="poke-search-input"
              style={{ paddingLeft: '0.75rem', maxWidth: '300px' }}
              placeholder="Search product name, category, shop..."
              value={productSearch}
              onChange={e => setProductSearch(e.target.value)}
            />
            <select
              className="poke-search-input"
              style={{ paddingLeft: '0.75rem', maxWidth: '190px' }}
              value={productStatusFilter}
              onChange={e => setProductStatusFilter(e.target.value)}
            >
              <option value="Pending">Pending Review</option>
              <option value="All">All Marketplace</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>

          {productsLoading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading Marketplace products...</div>
          ) : !modQueue || modQueue.products.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No Marketplace products match your moderation filter.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.6rem' }}>Product</th>
                    <th style={{ padding: '0.6rem' }}>Seller Shop</th>
                    <th style={{ padding: '0.6rem' }}>Category</th>
                    <th style={{ padding: '0.6rem' }}>Price / Stock</th>
                    <th style={{ padding: '0.6rem' }}>Status</th>
                    <th style={{ padding: '0.6rem' }}>Updated</th>
                    <th style={{ padding: '0.6rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {modQueue.products.map(p => (
                    <tr key={p.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            style={{ width: '42px', height: '42px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--border-color)', flexShrink: 0 }}
                            onError={e => { (e.currentTarget as HTMLImageElement).src = '/pokeball-icon.png'; }}
                          />
                          <div>
                            <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>#{p.id} {p.name}</div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                              {p.productType}{p.featuredPokemon ? ` • ${p.featuredPokemon}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{p.seller?.shopName || 'Unknown Shop'}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>/{p.seller?.slug} ({p.seller?.status})</div>
                      </td>
                      <td style={{ padding: '0.6rem' }}>{p.category}</td>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>${p.price.toFixed(2)}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>Stock: {p.stockCount}</div>
                      </td>
                      <td style={{ padding: '0.6rem' }}>
                        <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, ...getProductStatusStyle(p.approvalStatus) }}>
                          {p.approvalStatus}
                        </span>
                      </td>
                      <td style={{ padding: '0.6rem', color: 'var(--text-secondary)' }}>{formatVnDateTime(p.updatedAt)}</td>
                      <td style={{ padding: '0.6rem', textAlign: 'right' }}>
                        <button
                          type="button"
                          className="poke-btn poke-btn-secondary poke-btn-sm"
                          onClick={() => {
                            setSelectedProduct(p);
                            setModReason(p.rejectionReason || '');
                            setModNote('');
                          }}
                        >
                          Moderate / History
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Application Detail & Review Modal */}
      {selectedApp && (
        <div className="poke-modal-overlay" onClick={() => setSelectedApp(null)}>
          <div className="poke-modal" style={{ maxWidth: '720px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => setSelectedApp(null)} aria-label="Close">&times;</button>
            <h2 style={{ margin: '0 0 0.25rem', color: 'var(--text-main)' }}>Application #{selectedApp.id} — {selectedApp.shopName}</h2>
            <p style={{ margin: '0 0 1rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Applicant: {selectedApp.applicantUsername} • Status: <strong>{selectedApp.status}</strong> • Risk: <strong>{selectedApp.riskLevel} ({selectedApp.riskScore})</strong>
            </p>

            <div style={{ padding: '0.85rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', marginBottom: '1rem', fontSize: '0.84rem' }}>
              <div><strong>Category:</strong> {selectedApp.primaryCategory} • <strong>Business:</strong> {selectedApp.businessType}</div>
              <div><strong>Email:</strong> {selectedApp.contactEmail} ({selectedApp.applicantEmailVerified ? 'Verified' : 'Unverified'})</div>
              <div><strong>Phone:</strong> {selectedApp.contactPhone} ({selectedApp.applicantPhoneVerified ? 'Verified' : 'Unverified'})</div>
              <div><strong>Pickup Address:</strong> {selectedApp.pickupAddress}</div>
              <div><strong>Identity Masked:</strong> {selectedApp.identityNumberMasked || 'Not provided'}</div>
              <div style={{ marginTop: '0.4rem' }}><strong>Description:</strong> {selectedApp.description}</div>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <strong style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>Risk Signals</strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {selectedApp.riskFactors.map((f, idx) => (
                  <li key={`${f.code}-${idx}`}><strong>{f.label}</strong> ({f.scoreImpact > 0 ? `+${f.scoreImpact}` : '0'}): {f.detail}</li>
                ))}
              </ul>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <strong style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>Audit Log</strong>
              <div style={{ marginTop: '0.35rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {selectedApp.audits.map(au => (
                  <div key={au.id}>• [{formatVnDateTime(au.createdAt)}] <strong>{au.action}</strong> ({au.actorRole}): {au.note}</div>
                ))}
              </div>
            </div>

            {selectedApp.status !== 'Approved' && selectedApp.status !== 'Rejected' && (
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <input
                  className="poke-search-input"
                  style={{ paddingLeft: '0.75rem' }}
                  value={reviewNote}
                  onChange={e => setReviewNote(e.target.value)}
                  placeholder="Admin review note / RequestMoreInfo instruction..."
                />
                <input
                  className="poke-search-input"
                  style={{ paddingLeft: '0.75rem' }}
                  value={rejectionReason}
                  onChange={e => setRejectionReason(e.target.value)}
                  placeholder="Rejection reason (required if Rejecting)..."
                />
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" disabled={reviewBusy} onClick={() => void handleReview('RequestMoreInfo')}>
                    Request More Info
                  </button>
                  <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" style={{ color: 'var(--weakness-text)' }} disabled={reviewBusy} onClick={() => void handleReview('Reject')}>
                    Reject
                  </button>
                  <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={reviewBusy} onClick={() => void handleReview('Approve')}>
                    Approve Seller
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Seller Status Update Modal */}
      {statusModalSeller && (
        <div className="poke-modal-overlay" onClick={() => setStatusModalSeller(null)}>
          <div className="poke-modal" style={{ maxWidth: '460px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => setStatusModalSeller(null)} aria-label="Close">&times;</button>
            <h3 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)' }}>
              Set Seller '{statusModalSeller.seller.shopName}' → {statusModalSeller.nextStatus}
            </h3>
            <form onSubmit={handleSellerStatusSubmit}>
              <textarea
                className="poke-search-input"
                style={{ padding: '0.75rem', minHeight: '80px', marginBottom: '0.85rem' }}
                required={statusModalSeller.nextStatus !== 'Approved'}
                minLength={statusModalSeller.nextStatus !== 'Approved' ? 5 : 0}
                value={statusReason}
                onChange={e => setStatusReason(e.target.value)}
                placeholder="Reason for status change..."
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setStatusModalSeller(null)}>Cancel</button>
                <button type="submit" className="poke-btn poke-btn-primary poke-btn-sm" disabled={statusBusy}>
                  {statusBusy ? 'Saving...' : 'Confirm Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Moderation Modal */}
      {selectedProduct && (
        <div className="poke-modal-overlay" onClick={() => setSelectedProduct(null)}>
          <div className="poke-modal" style={{ maxWidth: '760px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => setSelectedProduct(null)} aria-label="Close">&times;</button>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <img
                src={selectedProduct.imageUrl}
                alt={selectedProduct.name}
                style={{ width: '92px', height: '92px', objectFit: 'cover', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', flexShrink: 0 }}
                onError={e => { (e.currentTarget as HTMLImageElement).src = '/pokeball-icon.png'; }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                  <h2 style={{ margin: 0, color: 'var(--text-main)' }}>#{selectedProduct.id} — {selectedProduct.name}</h2>
                  <span style={{ display: 'inline-block', padding: '2px 9px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, ...getProductStatusStyle(selectedProduct.approvalStatus) }}>
                    {selectedProduct.approvalStatus}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Shop: <strong>{selectedProduct.seller?.shopName || 'Unknown'}</strong> (/{selectedProduct.seller?.slug}) • Category: <strong>{selectedProduct.category}</strong> • Type: <strong>{selectedProduct.productType}</strong>
                </p>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem', color: 'var(--text-main)' }}>
                  Price: <strong>${selectedProduct.price.toFixed(2)}</strong>
                  {selectedProduct.originalPrice ? ` (was $${selectedProduct.originalPrice.toFixed(2)})` : ''} • Stock: <strong>{selectedProduct.stockCount}</strong> ({selectedProduct.inStock ? 'In Stock' : 'Out of Stock'})
                </p>
              </div>
            </div>

            <div style={{ padding: '0.85rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', marginBottom: '1rem', fontSize: '0.84rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div><strong>Description:</strong> {selectedProduct.description}</div>
              {(selectedProduct.material || selectedProduct.dimensions) && (
                <div>
                  {selectedProduct.material ? <><strong>Material:</strong> {selectedProduct.material} </> : null}
                  {selectedProduct.dimensions ? <>• <strong>Dimensions:</strong> {selectedProduct.dimensions}</> : null}
                </div>
              )}
              {(selectedProduct.availableSizes || selectedProduct.availableModels) && (
                <div>
                  {selectedProduct.availableSizes ? <><strong>Sizes:</strong> {selectedProduct.availableSizes} </> : null}
                  {selectedProduct.availableModels ? <>• <strong>Models:</strong> {selectedProduct.availableModels}</> : null}
                </div>
              )}
              {(selectedProduct.featuredPokemon || selectedProduct.pokemonDexNumber) && (
                <div>
                  <strong>Pokémon:</strong> {selectedProduct.featuredPokemon || '—'} {selectedProduct.pokemonDexNumber ? `(#${selectedProduct.pokemonDexNumber})` : ''}
                </div>
              )}
              {selectedProduct.rejectionReason && (
                <div style={{ color: 'var(--weakness-text)', fontWeight: 600 }}>
                  Current Rejection / Suspension Reason: {selectedProduct.rejectionReason}
                </div>
              )}
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <strong style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>Moderation History</strong>
              {selectedProduct.moderationHistory.length === 0 ? (
                <div style={{ marginTop: '0.3rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>No moderation entries yet.</div>
              ) : (
                <div style={{ marginTop: '0.35rem', fontSize: '0.8rem', color: 'var(--text-secondary)', maxHeight: '150px', overflowY: 'auto' }}>
                  {selectedProduct.moderationHistory.map(m => (
                    <div key={m.id} style={{ padding: '0.2rem 0' }}>
                      • [{formatVnDateTime(m.createdAt)}] <strong>{m.action}</strong> ({m.previousStatus || 'None'} → {m.newStatus}, {m.actorRole}{m.actorUsername ? `:${m.actorUsername}` : ''})
                      {m.reason ? ` — Reason: ${m.reason}` : ''}
                      {m.note ? ` (${m.note})` : ''}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <input
                className="poke-search-input"
                style={{ paddingLeft: '0.75rem' }}
                value={modNote}
                onChange={e => setModNote(e.target.value)}
                placeholder="Internal or approval note (optional)..."
              />
              <textarea
                className="poke-search-input"
                style={{ padding: '0.65rem 0.75rem', minHeight: '70px' }}
                value={modReason}
                onChange={e => setModReason(e.target.value)}
                placeholder="Rejection / Suspension reason (required, min 5 characters for Reject or Suspend)..."
              />
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                {selectedProduct.approvalStatus === 'Pending' && (
                  <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" style={{ color: 'var(--weakness-text)' }} disabled={modBusy} onClick={() => void handleModerateProduct('Reject')}>
                    Reject Product
                  </button>
                )}
                {(selectedProduct.approvalStatus === 'Approved' || selectedProduct.approvalStatus === 'Pending') && (
                  <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" style={{ color: '#B45309' }} disabled={modBusy} onClick={() => void handleModerateProduct('Suspend')}>
                    Suspend Product
                  </button>
                )}
                {selectedProduct.approvalStatus === 'Suspended' && (
                  <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={modBusy} onClick={() => void handleModerateProduct('Reinstate')}>
                    Reinstate Product
                  </button>
                )}
                {(selectedProduct.approvalStatus === 'Pending' || selectedProduct.approvalStatus === 'Rejected') && (
                  <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={modBusy} onClick={() => void handleModerateProduct('Approve')}>
                    Approve Live
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

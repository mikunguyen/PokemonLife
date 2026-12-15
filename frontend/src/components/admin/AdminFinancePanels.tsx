import React, { useState, useEffect, useCallback } from 'react';
import type {
  CommissionRule,
  AdminReconciliationResponse,
  AdminPayoutsResponse,
  SellerPayout
} from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatMoney, formatVnDateTime } from '../../services/adminOrdersApi';

interface AdminFinancePanelsProps {
  tab: 'commission' | 'reconciliation' | 'payouts';
  onToast: (text: string, ok?: boolean) => void;
}

export const AdminFinancePanels: React.FC<AdminFinancePanelsProps> = ({ tab, onToast }) => {
  const [rules, setRules] = useState<CommissionRule[]>([]);
  const [ruleRates, setRuleRates] = useState<Record<number, string>>({});
  const [rulesLoading, setRulesLoading] = useState(false);

  const [reconData, setReconData] = useState<AdminReconciliationResponse | null>(null);
  const [reconFilter, setReconFilter] = useState('Eligible');
  const [reconSearch, setReconSearch] = useState('');
  const [reconLoading, setReconLoading] = useState(false);

  const [payoutsData, setPayoutsData] = useState<AdminPayoutsResponse | null>(null);
  const [payoutFilter, setPayoutFilter] = useState('All');
  const [payoutSearch, setPayoutSearch] = useState('');
  const [payoutsLoading, setPayoutsLoading] = useState(false);
  const [selectedPayout, setSelectedPayout] = useState<SellerPayout | null>(null);
  const [txRef, setTxRef] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadRules = useCallback(async () => {
    setRulesLoading(true);
    try {
      const list = await marketplaceApi.adminGetCommissionRules();
      setRules(list);
      const map: Record<number, string> = {};
      for (const r of list) map[r.id] = String(r.commissionRatePercent);
      setRuleRates(map);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load commission rules.', false);
    } finally {
      setRulesLoading(false);
    }
  }, [onToast]);

  const loadReconciliation = useCallback(async () => {
    setReconLoading(true);
    try {
      const res = await marketplaceApi.adminGetReconciliationQueue({
        status: reconFilter,
        search: reconSearch,
        pageSize: 40
      });
      setReconData(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load reconciliation queue.', false);
    } finally {
      setReconLoading(false);
    }
  }, [reconFilter, reconSearch, onToast]);

  const loadPayouts = useCallback(async () => {
    setPayoutsLoading(true);
    try {
      const res = await marketplaceApi.adminGetPayouts({
        status: payoutFilter,
        search: payoutSearch,
        pageSize: 40
      });
      setPayoutsData(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load seller payouts.', false);
    } finally {
      setPayoutsLoading(false);
    }
  }, [payoutFilter, payoutSearch, onToast]);

  useEffect(() => {
    if (tab === 'commission') void loadRules();
    else if (tab === 'reconciliation') void loadReconciliation();
    else void loadPayouts();
  }, [tab, loadRules, loadReconciliation, loadPayouts]);

  const handleSaveRule = async (rule: CommissionRule) => {
    const val = parseFloat(ruleRates[rule.id] ?? '');
    if (isNaN(val) || val < 0 || val > 50) {
      onToast('Commission rate must be between 0% and 50%.', false);
      return;
    }
    setBusy(true);
    try {
      await marketplaceApi.adminUpdateCommissionRule(rule.id, {
        commissionRatePercent: val,
        description: rule.description || undefined,
        isActive: rule.isActive
      });
      onToast(`Updated '${rule.categoryName}' commission rate to ${val}%.`, true);
      await loadRules();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update rule.', false);
    } finally {
      setBusy(false);
    }
  };

  const handleReconcile = async (sellerOrderId: number) => {
    setBusy(true);
    try {
      const res = await marketplaceApi.adminReconcileSellerOrder(sellerOrderId, 'COD payment collected & verified by Admin.');
      onToast(res.message, true);
      await loadReconciliation();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reconciliation failed.', false);
    } finally {
      setBusy(false);
    }
  };

  const handleReviewPayout = async (decision: 'Approve' | 'MarkPaid' | 'Reject') => {
    if (!selectedPayout) return;
    if (decision === 'Reject' && rejectReason.trim().length < 5) {
      onToast('Rejection reason (min 5 characters) is required.', false);
      return;
    }
    setBusy(true);
    try {
      await marketplaceApi.adminReviewPayout(selectedPayout.id, {
        decision,
        note: reviewNote.trim() || undefined,
        rejectionReason: decision === 'Reject' ? rejectReason.trim() : undefined,
        transactionReference: decision === 'MarkPaid' ? txRef.trim() || undefined : undefined
      });
      onToast(`Payout #${selectedPayout.payoutCode} updated (${decision}).`, true);
      setSelectedPayout(null);
      setTxRef('');
      setReviewNote('');
      setRejectReason('');
      await loadPayouts();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Payout review failed.', false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {tab === 'commission' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
            Category Commission Rules
          </h2>
          <p style={{ margin: '0 0 1rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Configure platform commission percentages deducted from Marketplace Seller item subtotals.
          </p>
          {rulesLoading ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading commission rules...</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.6rem' }}>Category</th>
                    <th style={{ padding: '0.6rem' }}>Description</th>
                    <th style={{ padding: '0.6rem' }}>Rate (%)</th>
                    <th style={{ padding: '0.6rem' }}>Updated</th>
                    <th style={{ padding: '0.6rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map(r => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.6rem', fontWeight: 700, color: 'var(--text-main)' }}>{r.categoryName}</td>
                      <td style={{ padding: '0.6rem', color: 'var(--text-secondary)' }}>{r.description || '—'}</td>
                      <td style={{ padding: '0.6rem' }}>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="50"
                          className="poke-search-input"
                          style={{ paddingLeft: '0.6rem', maxWidth: '90px' }}
                          value={ruleRates[r.id] ?? String(r.commissionRatePercent)}
                          onChange={e => setRuleRates(prev => ({ ...prev, [r.id]: e.target.value }))}
                        />
                      </td>
                      <td style={{ padding: '0.6rem', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{formatVnDateTime(r.updatedAt)}</td>
                      <td style={{ padding: '0.6rem', textAlign: 'right' }}>
                        <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={busy} onClick={() => void handleSaveRule(r)}>
                          Save Rate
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

      {tab === 'reconciliation' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          {reconData?.summary && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
              {[
                { label: 'Eligible (Delivered + Paid)', value: `${reconData.summary.eligibleCount} (${formatMoney(reconData.summary.eligibleNetAmount)})` },
                { label: 'Awaiting Delivery / COD', value: reconData.summary.awaitingDeliveryOrCodCount },
                { label: 'Reconciled Orders', value: `${reconData.summary.reconciledCount} (${formatMoney(reconData.summary.reconciledNetAmount)})` },
                { label: 'Refunded Orders', value: reconData.summary.refundedCount }
              ].map(c => (
                <div key={c.label} style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700 }}>{c.label}</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>{c.value}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <input className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '280px' }} placeholder="Search order code or shop..." value={reconSearch} onChange={e => setReconSearch(e.target.value)} />
            <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '210px' }} value={reconFilter} onChange={e => setReconFilter(e.target.value)}>
              <option value="Eligible">Ready for Reconciliation</option>
              <option value="All">All Marketplace Orders</option>
              <option value="PendingReconciliation">PendingReconciliation</option>
              <option value="Unreconciled">Unreconciled</option>
              <option value="Reconciled">Reconciled</option>
              <option value="Refunded">Refunded</option>
            </select>
          </div>

          {reconLoading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading COD reconciliation queue...</div>
          ) : !reconData || reconData.orders.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No Marketplace sub-orders match your filter.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.55rem' }}>Sub-Order / Shop</th>
                    <th style={{ padding: '0.55rem' }}>Order / COD</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Gross</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Commission</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Seller Net</th>
                    <th style={{ padding: '0.55rem' }}>Reconciliation</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reconData.orders.map(so => (
                    <tr key={so.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.55rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>#{so.sellerOrderCode}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{so.sellerNameSnapshot}</div>
                      </td>
                      <td style={{ padding: '0.55rem' }}>
                        <div>Order: <strong>{so.orderStatus}</strong></div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>COD: <strong>{so.paymentStatus}</strong></div>
                      </td>
                      <td style={{ padding: '0.55rem', textAlign: 'right' }}>{formatMoney(so.subtotal, so.currency)}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'right' }}>{formatMoney(so.commissionAmount, so.currency)}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'right', fontWeight: 800, color: 'var(--strength-text)' }}>{formatMoney(so.netSellerAmount, so.currency)}</td>
                      <td style={{ padding: '0.55rem', fontWeight: 700 }}>{so.reconciliationStatus}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'right' }}>
                        {so.canReconcile ? (
                          <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={busy} onClick={() => void handleReconcile(so.id)}>
                            Reconcile &amp; Unlock
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                            {so.reconciliationStatus === 'Reconciled' ? formatVnDateTime(so.reconciledAt) : 'Requires Delivered + Paid'}
                          </span>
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

      {tab === 'payouts' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          {payoutsData?.summary && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
              {[
                { label: 'Pending', value: payoutsData.summary.pending },
                { label: 'Approved', value: payoutsData.summary.approved },
                { label: 'Paid', value: payoutsData.summary.paid },
                { label: 'Rejected', value: payoutsData.summary.rejected },
                { label: 'Queued Amount', value: formatMoney(payoutsData.summary.pendingAmount) },
                { label: 'Total Paid Out', value: formatMoney(payoutsData.summary.paidAmount) }
              ].map(c => (
                <div key={c.label} style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700 }}>{c.label}</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>{c.value}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <input className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '280px' }} placeholder="Search payout code, shop, bank..." value={payoutSearch} onChange={e => setPayoutSearch(e.target.value)} />
            <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '170px' }} value={payoutFilter} onChange={e => setPayoutFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Paid">Paid</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          {payoutsLoading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading payouts...</div>
          ) : !payoutsData || payoutsData.payouts.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No payout requests match your filter.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.55rem' }}>Payout / Seller</th>
                    <th style={{ padding: '0.55rem' }}>Bank Account</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Amount</th>
                    <th style={{ padding: '0.55rem' }}>Status</th>
                    <th style={{ padding: '0.55rem' }}>Requested</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payoutsData.payouts.map(p => (
                    <tr key={p.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.55rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>#{p.payoutCode}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{p.sellerShopName || `Seller #${p.sellerId}`}</div>
                      </td>
                      <td style={{ padding: '0.55rem', fontSize: '0.78rem' }}>
                        <strong>{p.bankName}</strong> ({p.accountNumberMasked})<br />{p.accountHolderName}
                      </td>
                      <td style={{ padding: '0.55rem', textAlign: 'right', fontWeight: 800 }}>{formatMoney(p.amount, p.currency)}</td>
                      <td style={{ padding: '0.55rem', fontWeight: 700 }}>{p.status}</td>
                      <td style={{ padding: '0.55rem', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{formatVnDateTime(p.requestedAt)}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'right' }}>
                        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setSelectedPayout(p)}>
                          Review / Process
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

      {selectedPayout && (
        <div className="poke-modal-overlay" onClick={() => !busy && setSelectedPayout(null)}>
          <div className="poke-modal" style={{ maxWidth: '520px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => !busy && setSelectedPayout(null)} aria-label="Close">&times;</button>
            <h3 style={{ margin: '0 0 0.35rem', color: 'var(--text-main)' }}>
              Payout #{selectedPayout.payoutCode} — {formatMoney(selectedPayout.amount, selectedPayout.currency)}
            </h3>
            <p style={{ margin: '0 0 0.85rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Seller: <strong>{selectedPayout.sellerShopName || `#${selectedPayout.sellerId}`}</strong> • Status: <strong>{selectedPayout.status}</strong>
            </p>
            <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', fontSize: '0.82rem', marginBottom: '0.9rem' }}>
              <div><strong>Bank:</strong> {selectedPayout.bankName}</div>
              <div><strong>Account:</strong> {selectedPayout.accountNumberMasked} — {selectedPayout.accountHolderName}</div>
              {selectedPayout.sellerNote && <div><strong>Seller Note:</strong> {selectedPayout.sellerNote}</div>}
              {selectedPayout.transactionReference && <div><strong>Transfer Ref:</strong> {selectedPayout.transactionReference}</div>}
            </div>

            {(selectedPayout.status === 'Pending' || selectedPayout.status === 'Approved') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={txRef} onChange={e => setTxRef(e.target.value)} placeholder="Bank transfer reference (when Marking Paid)..." />
                <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={reviewNote} onChange={e => setReviewNote(e.target.value)} placeholder="Admin note (optional)..." />
                <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Rejection reason (min 5 chars if Rejecting)..." />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" style={{ color: 'var(--weakness-text)' }} disabled={busy} onClick={() => void handleReviewPayout('Reject')}>
                    Reject &amp; Refund Balance
                  </button>
                  {selectedPayout.status === 'Pending' && (
                    <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" disabled={busy} onClick={() => void handleReviewPayout('Approve')}>
                      Approve
                    </button>
                  )}
                  <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={busy} onClick={() => void handleReviewPayout('MarkPaid')}>
                    Mark Transfer Paid
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

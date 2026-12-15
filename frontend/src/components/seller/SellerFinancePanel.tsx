import React, { useState, useEffect, useCallback } from 'react';
import type {
  SellerBalances,
  SellerLedgerResponse,
  SellerPayoutsResponse,
  CommissionRule
} from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatMoney, formatVnDateTime } from '../../services/adminOrdersApi';

interface SellerFinancePanelProps {
  mode: 'earnings' | 'payouts';
  onBalancesChange?: (balances: SellerBalances) => void;
}

const getPayoutBadge = (status: string): React.CSSProperties => {
  switch (status) {
    case 'Paid':
      return { backgroundColor: 'var(--strength-bg)', color: 'var(--strength-text)', border: '1px solid var(--strength-border)' };
    case 'Approved':
      return { backgroundColor: 'var(--info-bg)', color: '#1D4ED8', border: '1px solid var(--info-border)' };
    case 'Rejected':
      return { backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' };
    default:
      return { backgroundColor: 'var(--well-bg)', color: 'var(--text-main)', border: '1px solid var(--border-color)' };
  }
};

export const SellerFinancePanel: React.FC<SellerFinancePanelProps> = ({ mode, onBalancesChange }) => {
  const [ledgerData, setLedgerData] = useState<SellerLedgerResponse | null>(null);
  const [payoutsData, setPayoutsData] = useState<SellerPayoutsResponse | null>(null);
  const [commissionRules, setCommissionRules] = useState<CommissionRule[]>([]);
  const [bucketFilter, setBucketFilter] = useState('All');
  const [payoutStatusFilter, setPayoutStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [amount, setAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  const showToast = (text: string, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'earnings') {
        const [led, rules] = await Promise.all([
          marketplaceApi.sellerGetLedger({ bucket: bucketFilter, pageSize: 40 }),
          marketplaceApi.sellerGetCommissionRules()
        ]);
        setLedgerData(led);
        setCommissionRules(rules);
        onBalancesChange?.(led.balances);
      } else {
        const pay = await marketplaceApi.sellerGetPayouts({ status: payoutStatusFilter, pageSize: 30 });
        setPayoutsData(pay);
        onBalancesChange?.(pay.balances);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load financial data.', false);
    } finally {
      setLoading(false);
    }
  }, [mode, bucketFilter, payoutStatusFilter, onBalancesChange]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const balances = mode === 'earnings' ? ledgerData?.balances : payoutsData?.balances;

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (isNaN(num) || num < 1) {
      showToast('Minimum payout amount is $1.00.', false);
      return;
    }
    if (balances && num > balances.availableBalance) {
      showToast(`Amount exceeds withdrawable Available balance ($${balances.availableBalance.toFixed(2)}).`, false);
      return;
    }

    setSubmitting(true);
    try {
      const res = await marketplaceApi.sellerCreatePayout({
        amount: num,
        payoutMethod: 'BankTransfer',
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolderName: accountHolderName.trim(),
        note: note.trim() || undefined
      });
      showToast(`Payout request #${res.payout.payoutCode} submitted ($${res.payout.amount.toFixed(2)}).`, true);
      setAmount('');
      setNote('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create payout request.', false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {toast && (
        <div style={{
          padding: '0.8rem 1.1rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: toast.ok ? 'var(--strength-bg)' : 'var(--weakness-bg)',
          color: toast.ok ? 'var(--strength-text)' : 'var(--weakness-text)',
          border: `1px solid ${toast.ok ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
          fontWeight: 600
        }}>
          {toast.text}
        </div>
      )}

      {balances && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.8rem' }}>
          <div className="poke-card" style={{ padding: '1rem', borderRadius: 'var(--radius-md)', borderLeft: '4px solid #10B981' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700 }}>WITHDRAWABLE (AVAILABLE)</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--strength-text)' }}>{formatMoney(balances.availableBalance, balances.currency)}</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Reconciled COD funds</div>
          </div>
          <div className="poke-card" style={{ padding: '1rem', borderRadius: 'var(--radius-md)', borderLeft: '4px solid #F59E0B' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700 }}>PENDING SETTLEMENT</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)' }}>{formatMoney(balances.pendingBalance, balances.currency)}</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Awaiting COD collection &amp; reconciliation</div>
          </div>
          <div className="poke-card" style={{ padding: '1rem', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700 }}>IN PAYOUT QUEUE</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)' }}>{formatMoney(balances.pendingPayoutAmount, balances.currency)}</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Paid out: {formatMoney(balances.totalPaidOut, balances.currency)}</div>
          </div>
          <div className="poke-card" style={{ padding: '1rem', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700 }}>COMMISSION DEDUCTED</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--accent-primary)' }}>{formatMoney(balances.totalCommission, balances.currency)}</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Gross delivered: {formatMoney(balances.totalGrossSales, balances.currency)}</div>
          </div>
        </div>
      )}

      {mode === 'earnings' && (
        <>
          <div className="poke-card" style={{ padding: '1.25rem', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>Seller Ledger (Auditable Read-Only)</h2>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Funds move from Pending to Available only after COD payment collection &amp; Admin reconciliation.
                </p>
              </div>
              <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '170px' }} value={bucketFilter} onChange={e => setBucketFilter(e.target.value)}>
                <option value="All">All Buckets</option>
                <option value="Available">Available</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            {loading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading ledger...</div>
            ) : !ledgerData || ledgerData.entries.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No ledger transactions recorded yet.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                      <th style={{ padding: '0.55rem' }}>Entry</th>
                      <th style={{ padding: '0.55rem' }}>Bucket</th>
                      <th style={{ padding: '0.55rem' }}>Description</th>
                      <th style={{ padding: '0.55rem', textAlign: 'right' }}>Gross</th>
                      <th style={{ padding: '0.55rem', textAlign: 'right' }}>Commission</th>
                      <th style={{ padding: '0.55rem', textAlign: 'right' }}>Net Delta</th>
                      <th style={{ padding: '0.55rem' }}>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledgerData.entries.map(e => (
                      <tr key={e.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '0.55rem' }}>
                          <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{e.entryType}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{e.ledgerCode}{e.referenceCode ? ` • ${e.referenceCode}` : ''}</div>
                        </td>
                        <td style={{ padding: '0.55rem', fontWeight: 700 }}>{e.balanceBucket}</td>
                        <td style={{ padding: '0.55rem', color: 'var(--text-secondary)', maxWidth: '300px' }}>{e.description}</td>
                        <td style={{ padding: '0.55rem', textAlign: 'right' }}>{e.grossAmount !== 0 ? formatMoney(e.grossAmount, e.currency) : '—'}</td>
                        <td style={{ padding: '0.55rem', textAlign: 'right' }}>{e.commissionAmount !== 0 ? formatMoney(e.commissionAmount, e.currency) : '—'}</td>
                        <td style={{ padding: '0.55rem', textAlign: 'right', fontWeight: 800, color: e.amount >= 0 ? 'var(--strength-text)' : 'var(--weakness-text)' }}>
                          {e.amount >= 0 ? '+' : ''}{formatMoney(e.amount, e.currency)}
                        </td>
                        <td style={{ padding: '0.55rem', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{formatVnDateTime(e.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="poke-card" style={{ padding: '1.25rem', borderRadius: 'var(--radius-lg)' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>Active Category Commission Rates</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.65rem' }}>
              {commissionRules.map(r => (
                <div key={r.id} style={{ padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.86rem' }}>{r.categoryName}</div>
                  <div style={{ fontWeight: 800, color: 'var(--accent-primary)', fontSize: '1.1rem' }}>{r.commissionRatePercent}% fee</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {mode === 'payouts' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem', alignItems: 'start' }}>
          <form className="poke-card" style={{ padding: '1.25rem', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }} onSubmit={handleRequestPayout}>
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>Request Payout Withdrawal</h2>
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Withdrawable balance: <strong style={{ color: 'var(--strength-text)' }}>{formatMoney(balances?.availableBalance ?? 0, balances?.currency ?? 'USD')}</strong>
            </p>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.25rem' }}>Amount (USD)</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} type="number" step="0.01" min="1" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="10.00" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.25rem' }}>Bank Name</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} required minLength={2} value={bankName} onChange={e => setBankName(e.target.value)} placeholder="Vietcombank, Techcombank..." />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.25rem' }}>Account Number</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} required minLength={4} value={accountNumber} onChange={e => setAccountNumber(e.target.value)} placeholder="Account number" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.25rem' }}>Account Holder Name</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} required minLength={2} value={accountHolderName} onChange={e => setAccountHolderName(e.target.value)} placeholder="Full legal name" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.25rem' }}>Note (optional)</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={note} onChange={e => setNote(e.target.value)} placeholder="Withdrawal note..." />
            </div>
            <button type="submit" className="poke-btn poke-btn-primary" disabled={submitting || (balances?.availableBalance ?? 0) < 1}>
              {submitting ? 'Submitting...' : 'Submit Payout Request'}
            </button>
          </form>

          <div className="poke-card" style={{ padding: '1.25rem', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>Payout History</h2>
              <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '150px' }} value={payoutStatusFilter} onChange={e => setPayoutStatusFilter(e.target.value)}>
                <option value="All">All</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Paid">Paid</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
            {loading ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading payouts...</div>
            ) : !payoutsData || payoutsData.payouts.length === 0 ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No payout requests yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {payoutsData.payouts.map(p => (
                  <div key={p.id} style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', fontSize: '0.82rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <strong>#{p.payoutCode} • {formatMoney(p.amount, p.currency)}</strong>
                      <span style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, ...getPayoutBadge(p.status) }}>{p.status}</span>
                    </div>
                    <div style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                      {p.bankName} ({p.accountNumberMasked}) — {p.accountHolderName}
                    </div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.74rem', marginTop: '0.2rem' }}>
                      Requested: {formatVnDateTime(p.requestedAt)}
                      {p.transactionReference ? ` • Ref: ${p.transactionReference}` : ''}
                    </div>
                    {p.rejectionReason && (
                      <div style={{ color: 'var(--weakness-text)', fontWeight: 600, marginTop: '0.25rem' }}>Rejected: {p.rejectionReason}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

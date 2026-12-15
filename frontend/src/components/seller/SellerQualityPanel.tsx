import React, { useState, useEffect, useCallback } from 'react';
import type {
  SellerReview,
  SellerPerformanceMetrics,
  SellerViolationItem
} from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatVnDateTime } from '../../services/adminOrdersApi';

interface SellerQualityPanelProps {
  mode: 'reviews' | 'performance';
}

export const SellerQualityPanel: React.FC<SellerQualityPanelProps> = ({ mode }) => {
  const [reviews, setReviews] = useState<SellerReview[]>([]);
  const [avgRating, setAvgRating] = useState(5);
  const [perf, setPerf] = useState<SellerPerformanceMetrics | null>(null);
  const [violations, setViolations] = useState<SellerViolationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [appealTarget, setAppealTarget] = useState<SellerViolationItem | null>(null);
  const [appealNote, setAppealNote] = useState('');
  const [appealEvidence, setAppealEvidence] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  const showToast = (text: string, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'reviews') {
        const res = await marketplaceApi.sellerGetReviews(1);
        setReviews(res.reviews);
        setAvgRating(res.averageRating);
      } else {
        const [p, v] = await Promise.all([
          marketplaceApi.sellerGetPerformance(),
          marketplaceApi.sellerGetViolations()
        ]);
        setPerf(p);
        setViolations(v);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load quality control data.', false);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleReply = async (reviewId: number) => {
    const text = (replyDrafts[reviewId] || '').trim();
    if (text.length < 3) {
      showToast('Reply must be at least 3 characters.', false);
      return;
    }
    setBusy(true);
    try {
      await marketplaceApi.sellerReplyReview(reviewId, text);
      showToast('Reply posted successfully.', true);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to post reply.', false);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealTarget) return;
    setBusy(true);
    try {
      await marketplaceApi.sellerAppealViolation(appealTarget.id, appealNote.trim(), appealEvidence.trim() || undefined);
      showToast(`Appeal submitted for Violation #${appealTarget.id}.`, true);
      setAppealTarget(null);
      setAppealNote('');
      setAppealEvidence('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit appeal.', false);
    } finally {
      setBusy(false);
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

      {mode === 'reviews' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>Customer Reviews</h2>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Average store rating: <strong style={{ color: 'var(--accent-primary)' }}>{avgRating.toFixed(2)} ★</strong> ({reviews.length} reviews)
              </p>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading reviews...</div>
          ) : reviews.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No verified customer reviews yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {reviews.map(rv => (
                <div key={rv.id} style={{ padding: '0.9rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.35rem' }}>
                    <strong style={{ color: 'var(--text-main)' }}>
                      {rv.productName || `Product #${rv.productId}`} • {'★'.repeat(rv.rating)}{'☆'.repeat(5 - rv.rating)}
                    </strong>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      {rv.reviewerUsername} • {formatVnDateTime(rv.createdAt)}
                    </span>
                  </div>
                  {rv.title && <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{rv.title}</div>}
                  <p style={{ margin: '0.25rem 0', fontSize: '0.84rem', color: 'var(--text-main)' }}>{rv.comment}</p>

                  {rv.sellerReply ? (
                    <div style={{ marginTop: '0.5rem', padding: '0.55rem 0.75rem', borderRadius: '6px', backgroundColor: 'var(--card-bg)', borderLeft: '3px solid var(--accent-primary)', fontSize: '0.8rem' }}>
                      <strong>Your Reply:</strong> {rv.sellerReply}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem' }}>
                      <input
                        className="poke-search-input"
                        style={{ paddingLeft: '0.75rem' }}
                        value={replyDrafts[rv.id] || ''}
                        onChange={e => setReplyDrafts(prev => ({ ...prev, [rv.id]: e.target.value }))}
                        placeholder="Write a public reply to this customer..."
                      />
                      <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={busy} onClick={() => void handleReply(rv.id)}>
                        Reply
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'performance' && (
        <>
          {perf && (
            <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>Seller Quality &amp; Performance Scorecard</h2>
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Standing: <strong>{perf.healthStanding}</strong> • Watchlist/AtRisk thresholds apply only after {perf.thresholds.minimumOrdersBeforeWatchlist}+ orders (never auto-suspended for minor negative orders).
                  </p>
                </div>
                <span style={{ padding: '4px 12px', borderRadius: '999px', backgroundColor: perf.performanceScore >= 70 ? 'var(--strength-bg)' : 'var(--weakness-bg)', color: perf.performanceScore >= 70 ? 'var(--strength-text)' : 'var(--weakness-text)', fontWeight: 800 }}>
                  Score: {perf.performanceScore} / 100
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
                {[
                  { label: 'Seller Rating', value: `${perf.averageRating.toFixed(2)} ★ (${perf.totalReviews})` },
                  { label: 'On-Time Shipping', value: `${perf.onTimeShippingRate}% (${perf.onTimeShippedOrders}/${perf.shippedOrders})` },
                  { label: 'Cancellation Rate', value: `${perf.sellerCancellationRate}% (${perf.sellerCancelledOrders}/${perf.totalOrders})` },
                  { label: 'Complaint Rate', value: `${perf.complaintRate}% (${perf.confirmedComplaints} confirmed)` },
                  { label: 'Active Violations', value: String(perf.activeViolations) }
                ].map(m => (
                  <div key={m.label} style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700 }}>{m.label}</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>{m.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
            <h3 style={{ margin: '0 0 0.85rem', fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Violation History &amp; Appeals ({violations.length})
            </h3>
            {loading ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading violations...</div>
            ) : violations.length === 0 ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--strength-text)', fontWeight: 600 }}>✓ Clean record — no violations on file.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {violations.map(v => (
                  <div key={v.id} style={{ padding: '0.85rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', fontSize: '0.84rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <strong>#{v.id} {v.violationType} ({v.severity}) — Action: {v.actionTaken}</strong>
                      <span style={{ fontWeight: 700 }}>Appeal: {v.appealStatus}</span>
                    </div>
                    <p style={{ margin: '0.35rem 0', color: 'var(--text-main)' }}>{v.description}</p>
                    {v.appealResolutionNote && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        <strong>Admin Appeal Decision:</strong> {v.appealResolutionNote}
                      </div>
                    )}
                    {v.actionTaken !== 'Dismissed' && (v.appealStatus === 'None' || v.appealStatus === 'Rejected') && (
                      <div style={{ marginTop: '0.5rem' }}>
                        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => { setAppealTarget(v); setAppealNote(''); setAppealEvidence(''); }}>
                          Submit Appeal
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {appealTarget && (
        <div className="poke-modal-overlay" onClick={() => !busy && setAppealTarget(null)}>
          <div className="poke-modal" style={{ maxWidth: '500px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => !busy && setAppealTarget(null)} aria-label="Close">&times;</button>
            <h3 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)' }}>Appeal Violation #{appealTarget.id}</h3>
            <form onSubmit={handleSubmitAppeal} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <textarea className="poke-search-input" style={{ padding: '0.75rem', minHeight: '90px' }} required minLength={10} value={appealNote} onChange={e => setAppealNote(e.target.value)} placeholder="Explain corrective actions or proof of authenticity (min 10 chars)..." />
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={appealEvidence} onChange={e => setAppealEvidence(e.target.value)} placeholder="Supporting evidence URL (optional)..." />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setAppealTarget(null)}>Cancel</button>
                <button type="submit" className="poke-btn poke-btn-primary poke-btn-sm" disabled={busy}>{busy ? 'Submitting...' : 'Submit Appeal'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import type { ProductReportItem, SellerViolationItem } from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatVnDateTime } from '../../services/adminOrdersApi';

interface AdminQualityPanelsProps {
  tab: 'reports' | 'violations';
  onToast: (text: string, ok?: boolean) => void;
}

export const AdminQualityPanels: React.FC<AdminQualityPanelsProps> = ({ tab, onToast }) => {
  const [reports, setReports] = useState<ProductReportItem[]>([]);
  const [reportSummary, setReportSummary] = useState<{ total: number; open: number; underInvestigation: number; resolvedActionTaken: number; dismissed: number; criticalOpen: number } | null>(null);
  const [reportFilter, setReportFilter] = useState('All');
  const [reportSearch, setReportSearch] = useState('');
  const [selectedReport, setSelectedReport] = useState<ProductReportItem | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [suspendImm, setSuspendImm] = useState(true);

  const [violations, setViolations] = useState<SellerViolationItem[]>([]);
  const [violSummary, setViolSummary] = useState<{ total: number; pendingAppeals: number; critical: number; suspensions: number } | null>(null);
  const [appealFilter, setAppealFilter] = useState('All');
  const [selectedViolation, setSelectedViolation] = useState<SellerViolationItem | null>(null);
  const [appealResolutionNote, setAppealResolutionNote] = useState('');

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await marketplaceApi.adminGetReports({ status: reportFilter, search: reportSearch });
      setReports(res.reports);
      setReportSummary(res.summary);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load product reports.', false);
    } finally {
      setLoading(false);
    }
  }, [reportFilter, reportSearch, onToast]);

  const loadViolations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await marketplaceApi.adminGetViolations({ appealStatus: appealFilter });
      setViolations(res.violations);
      setViolSummary(res.summary);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load violations.', false);
    } finally {
      setLoading(false);
    }
  }, [appealFilter, onToast]);

  useEffect(() => {
    if (tab === 'reports') void loadReports();
    else void loadViolations();
  }, [tab, loadReports, loadViolations]);

  const handleReviewReport = async (action: 'Investigate' | 'Dismiss' | 'SuspendProduct' | 'SuspendProductAndSeller') => {
    if (!selectedReport) return;
    if (resolutionNote.trim().length < 5) {
      onToast('Resolution note (min 5 characters) is required.', false);
      return;
    }
    setBusy(true);
    try {
      await marketplaceApi.adminReviewReport(selectedReport.id, {
        action,
        resolutionNote: resolutionNote.trim(),
        suspendProductImmediately: action === 'Investigate' ? suspendImm : true
      });
      onToast(`Report #${selectedReport.reportCode} updated (${action}).`, true);
      setSelectedReport(null);
      setResolutionNote('');
      await loadReports();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Report review failed.', false);
    } finally {
      setBusy(false);
    }
  };

  const handleReviewAppeal = async (decision: 'Approve' | 'Reject') => {
    if (!selectedViolation) return;
    if (appealResolutionNote.trim().length < 5) {
      onToast('Appeal resolution note (min 5 characters) is required.', false);
      return;
    }
    setBusy(true);
    try {
      await marketplaceApi.adminReviewAppeal(selectedViolation.id, decision, appealResolutionNote.trim());
      onToast(`Appeal on Violation #${selectedViolation.id} ${decision}d.`, true);
      setSelectedViolation(null);
      setAppealResolutionNote('');
      await loadViolations();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Appeal review failed.', false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {tab === 'reports' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          {reportSummary && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
              {[
                { label: 'Open Reports', value: reportSummary.open },
                { label: 'Critical Open', value: reportSummary.criticalOpen },
                { label: 'Under Investigation', value: reportSummary.underInvestigation },
                { label: 'Action Taken', value: reportSummary.resolvedActionTaken },
                { label: 'Dismissed', value: reportSummary.dismissed }
              ].map(c => (
                <div key={c.label} style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700 }}>{c.label}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>{c.value}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <input className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '280px' }} placeholder="Search report code, product, shop..." value={reportSearch} onChange={e => setReportSearch(e.target.value)} />
            <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '190px' }} value={reportFilter} onChange={e => setReportFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="UnderInvestigation">UnderInvestigation</option>
              <option value="ResolvedActionTaken">ResolvedActionTaken</option>
              <option value="Dismissed">Dismissed</option>
            </select>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading reports...</div>
          ) : reports.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No product reports match your filter.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.55rem' }}>Report</th>
                    <th style={{ padding: '0.55rem' }}>Product / Shop</th>
                    <th style={{ padding: '0.55rem' }}>Reason / Severity</th>
                    <th style={{ padding: '0.55rem' }}>Status</th>
                    <th style={{ padding: '0.55rem' }}>Created</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map(r => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.55rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>#{r.reportCode}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>By: {r.reporterUsername || `User #${r.reporterUserId}`}</div>
                      </td>
                      <td style={{ padding: '0.55rem' }}>
                        <div style={{ fontWeight: 700 }}>{r.productName || `Product #${r.productId}`}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{r.sellerShopName || 'Official Store'}</div>
                      </td>
                      <td style={{ padding: '0.55rem' }}>
                        <div>{r.reasonCategory}</div>
                        <strong style={{ color: r.severity === 'Critical' || r.severity === 'High' ? 'var(--weakness-text)' : 'var(--text-secondary)' }}>{r.severity}</strong>
                      </td>
                      <td style={{ padding: '0.55rem', fontWeight: 700 }}>{r.status}</td>
                      <td style={{ padding: '0.55rem', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{formatVnDateTime(r.createdAt)}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'right' }}>
                        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => { setSelectedReport(r); setResolutionNote(r.resolutionNote || ''); }}>
                          Investigate / Resolve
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

      {tab === 'violations' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          {violSummary && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
              {[
                { label: 'Total Violations', value: violSummary.total },
                { label: 'Pending Appeals', value: violSummary.pendingAppeals },
                { label: 'Critical Active', value: violSummary.critical },
                { label: 'Suspensions', value: violSummary.suspensions }
              ].map(c => (
                <div key={c.label} style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700 }}>{c.label}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>{c.value}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '190px' }} value={appealFilter} onChange={e => setAppealFilter(e.target.value)}>
              <option value="All">All Appeals</option>
              <option value="Pending">Pending Appeals</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="None">No Appeal</option>
            </select>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading violations...</div>
          ) : violations.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No violations recorded.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.55rem' }}>Seller / Type</th>
                    <th style={{ padding: '0.55rem' }}>Severity / Action</th>
                    <th style={{ padding: '0.55rem' }}>Description</th>
                    <th style={{ padding: '0.55rem' }}>Appeal</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {violations.map(v => (
                    <tr key={v.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.55rem' }}>
                        <div style={{ fontWeight: 700 }}>{v.sellerShopName || `Seller #${v.sellerId}`}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{v.violationType}</div>
                      </td>
                      <td style={{ padding: '0.55rem' }}>
                        <div><strong>{v.severity}</strong></div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--weakness-text)' }}>{v.actionTaken}</div>
                      </td>
                      <td style={{ padding: '0.55rem', maxWidth: '280px' }}>{v.description}</td>
                      <td style={{ padding: '0.55rem', fontWeight: 700 }}>{v.appealStatus}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'right' }}>
                        {v.appealStatus === 'Pending' ? (
                          <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" onClick={() => { setSelectedViolation(v); setAppealResolutionNote(''); }}>
                            Review Appeal
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{formatVnDateTime(v.createdAt)}</span>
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

      {selectedReport && (
        <div className="poke-modal-overlay" onClick={() => !busy && setSelectedReport(null)}>
          <div className="poke-modal" style={{ maxWidth: '620px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => !busy && setSelectedReport(null)} aria-label="Close">&times;</button>
            <h3 style={{ margin: '0 0 0.35rem', color: 'var(--text-main)' }}>Report #{selectedReport.reportCode} — {selectedReport.reasonCategory} ({selectedReport.severity})</h3>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Product: <strong>{selectedReport.productName}</strong> ({selectedReport.productApprovalStatus}) • Shop: <strong>{selectedReport.sellerShopName || 'Official'}</strong>
            </p>
            <div style={{ padding: '0.8rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', fontSize: '0.84rem', marginBottom: '0.9rem' }}>
              <div><strong>Details:</strong> {selectedReport.details}</div>
              {selectedReport.evidenceUrl && <div><strong>Evidence:</strong> {selectedReport.evidenceUrl}</div>}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', marginBottom: '0.6rem' }}>
              <input type="checkbox" checked={suspendImm} onChange={e => setSuspendImm(e.target.checked)} />
              Apply immediate product suspension when starting Investigation
            </label>
            <textarea className="poke-search-input" style={{ padding: '0.65rem 0.75rem', minHeight: '75px', marginBottom: '0.75rem' }} value={resolutionNote} onChange={e => setResolutionNote(e.target.value)} placeholder="Investigation / enforcement resolution note (min 5 chars)..." />
            <div style={{ display: 'flex', gap: '0.45rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" disabled={busy} onClick={() => void handleReviewReport('Dismiss')}>Dismiss</button>
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" disabled={busy} onClick={() => void handleReviewReport('Investigate')}>Investigate</button>
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" style={{ color: '#B45309' }} disabled={busy} onClick={() => void handleReviewReport('SuspendProduct')}>Suspend Product</button>
              <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={busy} onClick={() => void handleReviewReport('SuspendProductAndSeller')}>Suspend Product &amp; Seller</button>
            </div>
          </div>
        </div>
      )}

      {selectedViolation && (
        <div className="poke-modal-overlay" onClick={() => !busy && setSelectedViolation(null)}>
          <div className="poke-modal" style={{ maxWidth: '520px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => !busy && setSelectedViolation(null)} aria-label="Close">&times;</button>
            <h3 style={{ margin: '0 0 0.4rem', color: 'var(--text-main)' }}>Appeal Review — Violation #{selectedViolation.id}</h3>
            <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', fontSize: '0.84rem', marginBottom: '0.8rem' }}>
              <div><strong>Seller:</strong> {selectedViolation.sellerShopName}</div>
              <div><strong>Seller Appeal:</strong> {selectedViolation.appealNote}</div>
            </div>
            <textarea className="poke-search-input" style={{ padding: '0.65rem 0.75rem', minHeight: '75px', marginBottom: '0.75rem' }} value={appealResolutionNote} onChange={e => setAppealResolutionNote(e.target.value)} placeholder="Decision explanation (min 5 chars)..." />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" style={{ color: 'var(--weakness-text)' }} disabled={busy} onClick={() => void handleReviewAppeal('Reject')}>Reject Appeal</button>
              <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" disabled={busy} onClick={() => void handleReviewAppeal('Approve')}>Approve &amp; Reinstate</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

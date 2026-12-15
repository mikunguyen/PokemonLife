import React, { useState, useEffect, useCallback } from 'react';
import type { AdminCustomCardItem } from '../../types/customCard';
import { customCardsApi } from '../../services/customCardsApi';
import { formatVnDateTime } from '../../services/adminOrdersApi';
import { CustomCardPreview } from '../cards/CustomCardPreview';

interface AdminCustomCardsPanelProps {
  onToast: (text: string, ok?: boolean) => void;
}

export const AdminCustomCardsPanel: React.FC<AdminCustomCardsPanelProps> = ({ onToast }) => {
  const [items, setItems] = useState<AdminCustomCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [reportedOnly, setReportedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [noteById, setNoteById] = useState<Record<number, string>>({});

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customCardsApi.adminGetCustomCards({
        status: statusFilter,
        reportedOnly,
        search
      });
      setItems(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load custom cards.', false);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, reportedOnly, search, onToast]);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const handleModerate = async (cardId: number, action: 'Disable' | 'Enable' | 'DismissReports') => {
    setBusyId(cardId);
    try {
      const res = await customCardsApi.adminModerateCustomCard(cardId, action, noteById[cardId]);
      onToast(res.message, true);
      await loadCards();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Moderation failed.', false);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>
            🃏 Custom Card Designs Moderation
          </h3>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Review reported custom designs, inspect ownership and uploaded artwork, and disable policy-violating designs.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            className="poke-search-input"
            style={{ paddingLeft: '0.75rem', width: '220px' }}
            placeholder="Search card or owner..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select
            className="poke-search-input"
            style={{ paddingLeft: '0.65rem', width: '140px' }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Reported">Reported</option>
            <option value="Active">Active</option>
            <option value="Disabled">Disabled</option>
          </select>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            <input type="checkbox" checked={reportedOnly} onChange={e => setReportedOnly(e.target.checked)} />
            Reported Only
          </label>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading custom cards...</div>
      ) : items.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', backgroundColor: 'var(--well-bg)', borderRadius: '10px' }}>
          No custom cards matched your filter criteria.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {items.map(({ card, reports }) => (
            <div
              key={card.id}
              style={{
                padding: '1rem',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--well-bg)',
                display: 'grid',
                gridTemplateColumns: '170px 1fr',
                gap: '1rem',
                alignItems: 'start'
              }}
            >
              <div>
                <CustomCardPreview card={card} compact />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong style={{ fontSize: '1rem', color: 'var(--text-main)' }}>
                      #{card.id} — {card.cardName}
                    </strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      Owner: <strong>{card.ownerUsername || `User #${card.userId}`}</strong> (ID {card.userId}) • Created: {formatVnDateTime(card.createdAt)}
                    </div>
                  </div>

                  <span style={{
                    padding: '3px 10px',
                    borderRadius: '999px',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    backgroundColor: card.status === 'Disabled' ? 'var(--weakness-bg)' : card.status === 'Reported' ? 'var(--info-bg)' : 'var(--strength-bg)',
                    color: card.status === 'Disabled' ? 'var(--weakness-text)' : card.status === 'Reported' ? '#1D4ED8' : 'var(--strength-text)'
                  }}>
                    {card.status} {card.reportCount > 0 ? `(${card.reportCount} reports)` : ''}
                  </span>
                </div>

                {card.adminNote && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--weakness-text)', fontWeight: 600 }}>
                    Admin Note: {card.adminNote}
                  </div>
                )}

                {reports.length > 0 && (
                  <div style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.55rem 0.75rem', fontSize: '0.78rem' }}>
                    <strong>Report History:</strong>
                    {reports.map(r => (
                      <div key={r.id} style={{ marginTop: '0.25rem', color: 'var(--text-secondary)' }}>
                        • [{r.reportCode}] <strong>{r.reason}</strong> by {r.reporterUsername || `User #${r.reporterUserId}`} ({r.status})
                        {r.details ? ` — "${r.details}"` : ''}
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.25rem' }}>
                  <input
                    className="poke-search-input"
                    style={{ paddingLeft: '0.7rem', maxWidth: '280px', fontSize: '0.8rem' }}
                    placeholder="Moderation note (optional)..."
                    value={noteById[card.id] || ''}
                    onChange={e => setNoteById(prev => ({ ...prev, [card.id]: e.target.value }))}
                  />
                  {card.status !== 'Disabled' ? (
                    <button
                      type="button"
                      className="poke-btn poke-btn-secondary poke-btn-sm"
                      style={{ color: 'var(--weakness-text)' }}
                      disabled={busyId === card.id}
                      onClick={() => void handleModerate(card.id, 'Disable')}
                    >
                      Disable Violating Design
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="poke-btn poke-btn-primary poke-btn-sm"
                      disabled={busyId === card.id}
                      onClick={() => void handleModerate(card.id, 'Enable')}
                    >
                      Re-enable Design
                    </button>
                  )}
                  {card.status === 'Reported' && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-secondary poke-btn-sm"
                      disabled={busyId === card.id}
                      onClick={() => void handleModerate(card.id, 'DismissReports')}
                    >
                      Dismiss Reports
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

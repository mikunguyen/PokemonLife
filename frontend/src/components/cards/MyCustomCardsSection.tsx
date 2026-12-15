import React, { useState, useEffect, useCallback } from 'react';
import type { CustomCardDesign } from '../../types/customCard';
import type { Product } from '../../types/product';
import { customCardsApi } from '../../services/customCardsApi';
import { formatVnDateTime } from '../../services/adminOrdersApi';
import { CustomCardPreview } from './CustomCardPreview';
import { CustomCardCreatorModal } from './CustomCardCreatorModal';

interface MyCustomCardsSectionProps {
  isAuthenticated: boolean;
  onOpenSignIn: () => void;
  onAddCustomPrintToCart: (
    product: Product,
    qty: number,
    selectedSize?: string,
    customOptions?: { customCardId?: number; customFinish?: string }
  ) => Promise<boolean>;
}

export const MyCustomCardsSection: React.FC<MyCustomCardsSectionProps> = ({
  isAuthenticated,
  onOpenSignIn,
  onAddCustomPrintToCart
}) => {
  const [cards, setCards] = useState<CustomCardDesign[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CustomCardDesign | null>(null);

  const loadMyCards = useCallback(async () => {
    if (!isAuthenticated) {
      setCards([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await customCardsApi.getMyCards();
      setCards(list);
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Unable to load saved custom cards.', ok: false });
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadMyCards();
  }, [loadMyCards]);

  const handleDuplicate = async (card: CustomCardDesign) => {
    setBusyId(card.id);
    setNotice(null);
    try {
      const copy = await customCardsApi.duplicateCard(card.id);
      setCards(prev => [copy, ...prev]);
      setNotice({ text: `Duplicated "${card.cardName}" as "${copy.cardName}".`, ok: true });
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Unable to duplicate card.', ok: false });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (card: CustomCardDesign) => {
    if (!window.confirm(`Delete custom card "${card.cardName}"? Past orders will remain intact.`)) return;
    setBusyId(card.id);
    setNotice(null);
    try {
      await customCardsApi.deleteCard(card.id);
      setCards(prev => prev.filter(c => c.id !== card.id));
      setNotice({ text: `Deleted "${card.cardName}".`, ok: true });
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Unable to delete card.', ok: false });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{
      marginTop: '2rem',
      backgroundColor: 'var(--card-bg)',
      borderRadius: 'var(--radius-lg)',
      border: '1px solid var(--border-color)',
      padding: '1.5rem',
      boxShadow: 'var(--shadow-card)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-color)' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
            🃏 My Custom Card Designs ({cards.length})
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Manage your original trading card creations, duplicate templates, or order physical studio prints.
          </p>
        </div>

        <button
          type="button"
          className="poke-btn poke-btn-primary poke-btn-sm"
          onClick={() => {
            setEditingCard(null);
            setCreatorOpen(true);
          }}
        >
          ✨ New Custom Card
        </button>
      </div>

      {notice && (
        <div style={{
          padding: '0.65rem 0.9rem',
          borderRadius: '8px',
          marginBottom: '1rem',
          backgroundColor: notice.ok ? 'var(--strength-bg)' : 'var(--weakness-bg)',
          color: notice.ok ? 'var(--strength-text)' : 'var(--weakness-text)',
          border: `1px solid ${notice.ok ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
          fontSize: '0.84rem',
          fontWeight: 700
        }}>
          {notice.text}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Loading saved custom card designs...
        </div>
      ) : cards.length === 0 ? (
        <div style={{ padding: '2.5rem 1.25rem', textAlign: 'center', backgroundColor: 'var(--well-bg)', borderRadius: '10px', border: '1px dashed var(--border-color)' }}>
          <div style={{ fontSize: '2rem', marginBottom: '0.4rem' }}>✨</div>
          <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
            No Custom Cards Saved Yet
          </div>
          <p style={{ margin: '0 0 1rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Create your own trading card with custom artwork, stats, abilities, and studio print finishes.
          </p>
          <button
            type="button"
            className="poke-btn poke-btn-primary poke-btn-sm"
            onClick={() => {
              setEditingCard(null);
              setCreatorOpen(true);
            }}
          >
            Start Designing Now
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '1rem' }}>
          {cards.map(card => {
            const isDisabled = card.status === 'Disabled';
            return (
              <div
                key={card.id}
                style={{
                  backgroundColor: 'var(--well-bg)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '0.9rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem'
                }}
              >
                <CustomCardPreview card={card} compact />

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                    <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {card.cardName}
                    </strong>
                    <span style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: '999px',
                      backgroundColor: isDisabled ? 'var(--weakness-bg)' : card.status === 'Reported' ? 'var(--info-bg)' : 'var(--strength-bg)',
                      color: isDisabled ? 'var(--weakness-text)' : card.status === 'Reported' ? '#1D4ED8' : 'var(--strength-text)'
                    }}>
                      {card.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Updated {formatVnDateTime(card.updatedAt)}
                  </div>
                  {isDisabled && card.adminNote && (
                    <div style={{ fontSize: '0.73rem', color: 'var(--weakness-text)', marginTop: '4px', fontWeight: 600 }}>
                      Note: {card.adminNote}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: 'auto' }}>
                  {!isDisabled && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-primary poke-btn-sm"
                      style={{ flex: '1 1 auto', fontSize: '0.75rem', padding: '0.35rem 0.55rem' }}
                      onClick={() => {
                        setEditingCard(card);
                        setCreatorOpen(true);
                      }}
                    >
                      Edit / Order Print
                    </button>
                  )}
                  {!isDisabled && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-secondary poke-btn-sm"
                      style={{ fontSize: '0.75rem', padding: '0.35rem 0.55rem' }}
                      disabled={busyId === card.id}
                      onClick={() => void handleDuplicate(card)}
                    >
                      Duplicate
                    </button>
                  )}
                  <button
                    type="button"
                    className="poke-btn poke-btn-secondary poke-btn-sm"
                    style={{ fontSize: '0.75rem', padding: '0.35rem 0.55rem', color: 'var(--weakness-text)' }}
                    disabled={busyId === card.id}
                    onClick={() => void handleDelete(card)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CustomCardCreatorModal
        isOpen={creatorOpen}
        onClose={() => setCreatorOpen(false)}
        isAuthenticated={isAuthenticated}
        onOpenSignIn={onOpenSignIn}
        initialCard={editingCard}
        onSaved={() => void loadMyCards()}
        onAddCustomPrintToCart={onAddCustomPrintToCart}
      />
    </div>
  );
};

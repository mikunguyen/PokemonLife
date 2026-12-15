import React from 'react';

export interface CardPreviewData {
  cardName: string;
  creatureName?: string | null;
  templateId: string;
  cardType?: string | null;
  hp?: number | null;
  attack?: number | null;
  defense?: number | null;
  rarity?: string | null;
  abilityName?: string | null;
  abilityDescription?: string | null;
  flavorText?: string | null;
  cardNumber?: string | null;
  cardBackground?: string | null;
  borderStyle?: string | null;
  textColor?: string | null;
  uploadedImageUrl?: string | null;
  imageCropX?: number;
  imageCropY?: number;
  imageZoom?: number;
  printFinish?: string | null;
}

interface CustomCardPreviewProps {
  card: CardPreviewData;
  compact?: boolean;
}

const TEMPLATE_VISUALS: Record<
  string,
  { bg: string; accent: string; badgeBg: string; panelBg: string; defaultText: string }
> = {
  'classic-fantasy': {
    bg: 'linear-gradient(155deg, #F5EEDB 0%, #E7D8B6 55%, #D9C398 100%)',
    accent: '#B45309',
    badgeBg: 'rgba(180, 83, 9, 0.14)',
    panelBg: 'rgba(255, 252, 245, 0.78)',
    defaultText: '#1E293B'
  },
  'fire-element': {
    bg: 'linear-gradient(155deg, #450A0A 0%, #7F1D1D 50%, #2A0808 100%)',
    accent: '#F97316',
    badgeBg: 'rgba(249, 115, 22, 0.22)',
    panelBg: 'rgba(24, 6, 6, 0.65)',
    defaultText: '#FFF7ED'
  },
  'water-element': {
    bg: 'linear-gradient(155deg, #082F49 0%, #0C4A6E 52%, #041C2C 100%)',
    accent: '#38BDF8',
    badgeBg: 'rgba(56, 189, 248, 0.22)',
    panelBg: 'rgba(4, 24, 38, 0.65)',
    defaultText: '#F0F9FF'
  },
  'nature-element': {
    bg: 'linear-gradient(155deg, #052E16 0%, #14532D 52%, #0A2213 100%)',
    accent: '#4ADE80',
    badgeBg: 'rgba(74, 222, 128, 0.20)',
    panelBg: 'rgba(6, 26, 15, 0.65)',
    defaultText: '#ECFDF5'
  },
  'electric-element': {
    bg: 'linear-gradient(155deg, #2D2305 0%, #524008 52%, #1D1602 100%)',
    accent: '#FACC15',
    badgeBg: 'rgba(250, 204, 21, 0.22)',
    panelBg: 'rgba(26, 20, 4, 0.68)',
    defaultText: '#FEFCE8'
  },
  'dark-element': {
    bg: 'linear-gradient(155deg, #161224 0%, #2E1065 55%, #0D0916 100%)',
    accent: '#A78BFA',
    badgeBg: 'rgba(167, 139, 250, 0.22)',
    panelBg: 'rgba(14, 10, 24, 0.72)',
    defaultText: '#F5F3FF'
  },
  'legendary-creature': {
    bg: 'linear-gradient(145deg, #23192D 0%, #432357 45%, #1A1324 100%)',
    accent: '#FBBF24',
    badgeBg: 'rgba(251, 191, 36, 0.22)',
    panelBg: 'rgba(20, 14, 28, 0.72)',
    defaultText: '#FFFBEB'
  },
  'minimalist-card': {
    bg: 'linear-gradient(160deg, #FFFFFF 0%, #F1F5F9 100%)',
    accent: '#334155',
    badgeBg: 'rgba(51, 65, 85, 0.1)',
    panelBg: 'rgba(255, 255, 255, 0.92)',
    defaultText: '#0F172A'
  }
};

function getBorderFrameStyle(borderStyle?: string | null, accentHex?: string): React.CSSProperties {
  switch (borderStyle) {
    case 'gold-foil':
      return {
        border: '8px solid #D4AF37',
        boxShadow: 'inset 0 0 0 2px rgba(255,248,220,0.65), 0 12px 28px rgba(0,0,0,0.28)'
      };
    case 'prismatic':
      return {
        border: '8px solid transparent',
        backgroundOrigin: 'border-box',
        boxShadow: '0 0 0 4px #A855F7, 0 0 0 8px #38BDF8, 0 12px 28px rgba(0,0,0,0.32)'
      };
    case 'dark-obsidian':
      return {
        border: '8px solid #1E293B',
        boxShadow: `inset 0 0 0 2px ${accentHex || '#6366F1'}, 0 12px 28px rgba(0,0,0,0.35)`
      };
    case 'minimal-clean':
      return {
        border: '5px solid #CBD5E1',
        boxShadow: '0 8px 22px rgba(15, 23, 42, 0.15)'
      };
    case 'classic-frame':
    default:
      return {
        border: `8px solid ${accentHex || '#94A3B8'}`,
        boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.45), 0 12px 26px rgba(0,0,0,0.24)'
      };
  }
}

function renderOriginalElementEmblem(templateId: string, color: string) {
  switch (templateId) {
    case 'fire-element':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2">
          <path d="M12 2c2.5 4.2 6 6.8 6 11a6 6 0 1 1-12 0c0-2.7 1.3-4.9 3-6.8.2 1.8 1.2 2.8 2.2 3.1C11 6.7 11.4 4.1 12 2z" />
        </svg>
      );
    case 'water-element':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2">
          <path d="M12 2.5C8 8 6 11.3 6 14.5a6 6 0 1 0 12 0c0-3.2-2-6.5-6-12z" />
        </svg>
      );
    case 'nature-element':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2">
          <path d="M5 19C5 10 11 5 20 4c-1 9-6 15-15 15z" />
          <path d="M5 19l8-8" />
        </svg>
      );
    case 'electric-element':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2">
          <polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" />
        </svg>
      );
    case 'dark-element':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      );
    case 'legendary-creature':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2">
          <polygon points="12 2 15 9 22 9.5 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9.5 9 9 12 2" />
        </svg>
      );
    case 'minimalist-card':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2">
          <rect x="4" y="4" width="16" height="16" rx="4" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    default:
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2">
          <path d="M12 2l7 4v6c0 5-3.2 8.5-7 10-3.8-1.5-7-5-7-10V6l7-4z" />
        </svg>
      );
  }
}

export const CustomCardPreview: React.FC<CustomCardPreviewProps> = ({ card, compact = false }) => {
  const theme = TEMPLATE_VISUALS[card.templateId] || TEMPLATE_VISUALS['classic-fantasy'];
  const effectiveTextColor = card.textColor || theme.defaultText;
  const effectiveBackground = card.cardBackground
    ? `linear-gradient(155deg, ${card.cardBackground} 0%, ${card.cardBackground}dd 100%)`
    : theme.bg;
  const borderCss = getBorderFrameStyle(card.borderStyle, theme.accent);
  const cropX = card.imageCropX ?? 50;
  const cropY = card.imageCropY ?? 50;
  const zoom = card.imageZoom ?? 1;
  const isHolo = card.printFinish === 'Holographic Foil' || card.templateId === 'legendary-creature';

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: compact ? '200px' : '320px',
        aspectRatio: '5 / 7',
        borderRadius: compact ? '12px' : '16px',
        background: effectiveBackground,
        color: effectiveTextColor,
        padding: compact ? '0.55rem' : '0.85rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflow: 'hidden',
        boxSizing: 'border-box',
        fontFamily: 'inherit',
        ...borderCss,
        margin: '0 auto',
        userSelect: 'none'
      }}
    >
      {/* Subtle Holographic Shimmer Overlay */}
      {isHolo && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background: 'linear-gradient(125deg, rgba(255,255,255,0) 20%, rgba(255,255,255,0.14) 38%, rgba(56,189,248,0.12) 52%, rgba(236,72,153,0.10) 68%, rgba(255,255,255,0) 85%)',
            mixBlendMode: 'screen'
          }}
        />
      )}

      {/* Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', position: 'relative', zIndex: 1 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{
            fontSize: compact ? '0.78rem' : '1.02rem',
            fontWeight: 800,
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}>
            {card.cardName || 'Untitled Card'}
          </div>
          {card.creatureName && (
            <div style={{ fontSize: compact ? '0.62rem' : '0.72rem', opacity: 0.85, fontWeight: 600 }}>
              {card.creatureName}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          {card.hp !== null && card.hp !== undefined && (
            <span style={{
              fontSize: compact ? '0.65rem' : '0.82rem',
              fontWeight: 900,
              padding: compact ? '1px 5px' : '2px 7px',
              borderRadius: '999px',
              backgroundColor: theme.badgeBg,
              border: `1px solid ${theme.accent}66`
            }}>
              HP {card.hp}
            </span>
          )}
          <span
            title={card.cardType || 'Element'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: compact ? '22px' : '28px',
              height: compact ? '22px' : '28px',
              borderRadius: '50%',
              backgroundColor: theme.badgeBg,
              border: `1px solid ${theme.accent}88`
            }}
          >
            {renderOriginalElementEmblem(card.templateId, theme.accent)}
          </span>
        </div>
      </div>

      {/* Artwork Window */}
      <div style={{
        position: 'relative',
        flex: '0 0 46%',
        margin: compact ? '0.35rem 0' : '0.55rem 0',
        borderRadius: '8px',
        overflow: 'hidden',
        border: `2px solid ${theme.accent}88`,
        backgroundColor: 'rgba(0,0,0,0.22)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1
      }}>
        {card.uploadedImageUrl ? (
          <img
            src={card.uploadedImageUrl}
            alt={card.cardName || 'Custom Card Artwork'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${cropX}% ${cropY}%`,
              transform: `scale(${zoom})`,
              transformOrigin: `${cropX}% ${cropY}%`,
              transition: 'object-position 0.1s ease, transform 0.1s ease'
            }}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: '0.75rem', opacity: 0.72, fontSize: compact ? '0.65rem' : '0.8rem' }}>
            <div style={{ fontSize: compact ? '1.3rem' : '2rem', marginBottom: '0.2rem' }}>🖼️</div>
            <div>{compact ? 'No Artwork' : 'Upload Artwork (PNG / JPG / WEBP)'}</div>
          </div>
        )}

        {card.cardType && (
          <span style={{
            position: 'absolute',
            bottom: '6px',
            left: '6px',
            fontSize: compact ? '0.56rem' : '0.65rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            padding: '2px 7px',
            borderRadius: '999px',
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            color: '#FFFFFF'
          }}>
            {card.cardType}
          </span>
        )}
      </div>

      {/* Ability & Lore Box */}
      <div style={{
        flex: 1,
        backgroundColor: theme.panelBg,
        borderRadius: '8px',
        padding: compact ? '0.35rem 0.45rem' : '0.55rem 0.7rem',
        border: `1px solid ${theme.accent}44`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.35rem',
        zIndex: 1,
        overflow: 'hidden'
      }}>
        <div>
          {card.abilityName && (
            <div style={{
              fontSize: compact ? '0.66rem' : '0.82rem',
              fontWeight: 800,
              color: theme.accent,
              marginBottom: '2px'
            }}>
              ✦ {card.abilityName}
            </div>
          )}
          {card.abilityDescription && !compact && (
            <div style={{
              fontSize: '0.74rem',
              lineHeight: 1.35,
              opacity: 0.92,
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden'
            }}>
              {card.abilityDescription}
            </div>
          )}
        </div>

        {/* Combat Stats Strip */}
        {(card.attack !== null && card.attack !== undefined) || (card.defense !== null && card.defense !== undefined) ? (
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: compact ? '0.6rem' : '0.74rem',
            fontWeight: 800,
            paddingTop: '0.25rem',
            borderTop: `1px dashed ${theme.accent}44`
          }}>
            <span>{card.attack !== null && card.attack !== undefined ? `⚔️ ATK ${card.attack}` : ''}</span>
            <span>{card.defense !== null && card.defense !== undefined ? `🛡️ DEF ${card.defense}` : ''}</span>
          </div>
        ) : null}

        {card.flavorText && !compact && (
          <div style={{
            fontSize: '0.67rem',
            fontStyle: 'italic',
            opacity: 0.75,
            borderTop: `1px solid ${theme.accent}22`,
            paddingTop: '3px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}>
            “{card.flavorText}”
          </div>
        )}
      </div>

      {/* Footer Meta */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: compact ? '0.55rem' : '0.66rem',
        opacity: 0.8,
        marginTop: '0.3rem',
        fontWeight: 700,
        zIndex: 1
      }}>
        <span>{card.cardNumber || '#001/100'}</span>
        <span>{card.rarity || 'Rare'} • Original Studio</span>
      </div>
    </div>
  );
};

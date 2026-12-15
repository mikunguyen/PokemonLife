import React, { useState, useEffect } from 'react';
import type {
  CustomCardDesign,
  CustomCardOptionsResponse,
  CustomCardUpsertPayload
} from '../../types/customCard';
import type { Product } from '../../types/product';
import { customCardsApi } from '../../services/customCardsApi';
import { CustomCardPreview } from './CustomCardPreview';
import { formatMoney } from '../../services/adminOrdersApi';

interface CustomCardCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  onOpenSignIn: () => void;
  initialCard?: CustomCardDesign | null;
  onSaved?: (card: CustomCardDesign) => void;
  onAddCustomPrintToCart?: (
    product: Product,
    qty: number,
    selectedSize: string,
    customOptions: { customCardId: number; customFinish: string }
  ) => Promise<boolean>;
}

const CARD_TYPES = ['Fire', 'Water', 'Nature', 'Electric', 'Dark', 'Arcane', 'Dragon', 'Steel', 'Light', 'Neutral'];
const RARITIES = ['Common', 'Uncommon', 'Rare', 'Ultra Rare', 'Legendary', 'Mythic'];
const BORDER_STYLES = [
  { id: 'gold-foil', label: 'Gold Foil Trim' },
  { id: 'classic-frame', label: 'Classic Element Frame' },
  { id: 'prismatic', label: 'Prismatic Holo Edge' },
  { id: 'dark-obsidian', label: 'Dark Obsidian Rim' },
  { id: 'minimal-clean', label: 'Minimal Gallery Border' }
];

export const CustomCardCreatorModal: React.FC<CustomCardCreatorModalProps> = ({
  isOpen,
  onClose,
  isAuthenticated,
  onOpenSignIn,
  initialCard,
  onSaved,
  onAddCustomPrintToCart
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [options, setOptions] = useState<CustomCardOptionsResponse | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Card Fields
  const [templateId, setTemplateId] = useState('classic-fantasy');
  const [cardName, setCardName] = useState('Aetherion Flare');
  const [creatureName, setCreatureName] = useState('Celestial Drake');
  const [cardType, setCardType] = useState('Fire');
  const [hp, setHp] = useState<string>('140');
  const [attack, setAttack] = useState<string>('95');
  const [defense, setDefense] = useState<string>('80');
  const [rarity, setRarity] = useState('Ultra Rare');
  const [abilityName, setAbilityName] = useState('Solar Nova');
  const [abilityDescription, setAbilityDescription] = useState('Deal 40 extra damage if an Element crest is active on your field.');
  const [flavorText, setFlavorText] = useState('Forged in starlight beyond the eastern ridge.');
  const [cardNumber, setCardNumber] = useState('001/100');
  const [cardBackground, setCardBackground] = useState('#F5EEDB');
  const [borderStyle, setBorderStyle] = useState('gold-foil');
  const [textColor, setTextColor] = useState('#1E293B');

  // Uploaded artwork + crop state
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [imageCropX, setImageCropX] = useState(50);
  const [imageCropY, setImageCropY] = useState(50);
  const [imageZoom, setImageZoom] = useState(1);
  const [uploading, setUploading] = useState(false);

  // Print Order fields (Step 4 & 5)
  const [printSize, setPrintSize] = useState('Standard 63x88mm');
  const [printFinish, setPrintFinish] = useState('Matte 350gsm');
  const [quantity, setQuantity] = useState(1);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    customCardsApi.getOptions()
      .then(res => setOptions(res))
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialCard) {
      setEditingId(initialCard.id);
      setTemplateId(initialCard.templateId || 'classic-fantasy');
      setCardName(initialCard.cardName || '');
      setCreatureName(initialCard.creatureName || '');
      setCardType(initialCard.cardType || 'Fire');
      setHp(initialCard.hp !== null && initialCard.hp !== undefined ? String(initialCard.hp) : '');
      setAttack(initialCard.attack !== null && initialCard.attack !== undefined ? String(initialCard.attack) : '');
      setDefense(initialCard.defense !== null && initialCard.defense !== undefined ? String(initialCard.defense) : '');
      setRarity(initialCard.rarity || 'Rare');
      setAbilityName(initialCard.abilityName || '');
      setAbilityDescription(initialCard.abilityDescription || '');
      setFlavorText(initialCard.flavorText || '');
      setCardNumber(initialCard.cardNumber || '');
      setCardBackground(initialCard.cardBackground || '');
      setBorderStyle(initialCard.borderStyle || 'gold-foil');
      setTextColor(initialCard.textColor || '#FFFFFF');
      setUploadedImageUrl(initialCard.uploadedImageUrl || null);
      setImageCropX(initialCard.imageCropX ?? 50);
      setImageCropY(initialCard.imageCropY ?? 50);
      setImageZoom(initialCard.imageZoom ?? 1);
      setStep(3);
    } else {
      setEditingId(null);
      setStep(1);
    }
  }, [isOpen, initialCard]);

  if (!isOpen) return null;

  const handleSelectTemplate = (tId: string) => {
    setTemplateId(tId);
    const tpl = options?.templates.find(t => t.id === tId);
    if (tpl) {
      setCardType(tpl.defaultType);
      setCardBackground(tpl.defaultBackground);
      setBorderStyle(tpl.defaultBorderStyle);
      setTextColor(tpl.defaultTextColor);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isAuthenticated) {
      setFeedback({ text: 'Please sign in first to upload custom card artwork.', ok: false });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      const res = await customCardsApi.uploadImage(file);
      setUploadedImageUrl(res.uploadedImageUrl);
      setImageCropX(50);
      setImageCropY(50);
      setImageZoom(1);
      setFeedback({ text: `Uploaded ${file.name} (${Math.round(res.sizeBytes / 1024)} KB) successfully!`, ok: true });
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : 'Image upload failed.', ok: false });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const buildPayload = (): CustomCardUpsertPayload => ({
    cardName: cardName.trim(),
    creatureName: creatureName.trim() || null,
    templateId,
    cardType: cardType.trim() || null,
    hp: hp.trim() !== '' ? Number(hp) : null,
    attack: attack.trim() !== '' ? Number(attack) : null,
    defense: defense.trim() !== '' ? Number(defense) : null,
    rarity: rarity.trim() || null,
    abilityName: abilityName.trim() || null,
    abilityDescription: abilityDescription.trim() || null,
    flavorText: flavorText.trim() || null,
    cardNumber: cardNumber.trim() || null,
    cardBackground: cardBackground.trim() || null,
    borderStyle,
    textColor: textColor.trim() || null,
    uploadedImageUrl,
    imageCropX,
    imageCropY,
    imageZoom
  });

  const handleSaveCard = async (): Promise<CustomCardDesign | null> => {
    if (!isAuthenticated) {
      setFeedback({ text: 'Please sign in to save your custom card design.', ok: false });
      return null;
    }
    if (!cardName.trim()) {
      setFeedback({ text: 'Card Name is required before saving.', ok: false });
      return null;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const saved = editingId
        ? await customCardsApi.updateCard(editingId, buildPayload())
        : await customCardsApi.createCard(buildPayload());
      setEditingId(saved.id);
      setFeedback({ text: `Saved custom card "${saved.cardName}" (#${saved.id}) to your account!`, ok: true });
      onSaved?.(saved);
      return saved;
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : 'Failed to save custom card.', ok: false });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const sizeOpt = options?.printSizes.find(s => s.id === printSize);
  const finishOpt = options?.printFinishes.find(f => f.id === printFinish);
  const basePrice = options?.customPrintedProduct?.price ?? 9.99;
  const computedUnitPrice = Number((basePrice + (sizeOpt?.surcharge ?? 0) + (finishOpt?.surcharge ?? 0)).toFixed(2));

  const handleOrderCustomCard = async () => {
    if (!isAuthenticated) {
      onOpenSignIn();
      return;
    }
    if (!options?.customPrintedProduct || !onAddCustomPrintToCart) {
      setFeedback({ text: 'Physical custom printing product is currently unavailable.', ok: false });
      return;
    }
    const saved = await handleSaveCard();
    if (!saved) return;

    setBusy(true);
    try {
      const ok = await onAddCustomPrintToCart(
        options.customPrintedProduct,
        Math.max(1, Math.min(99, quantity)),
        printSize,
        { customCardId: saved.id, customFinish: printFinish }
      );
      if (ok) {
        setFeedback({ text: `Added ${quantity}x "${saved.cardName}" (${printSize} • ${printFinish}) to cart!`, ok: true });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="poke-modal-overlay" onClick={onClose}>
      <div
        className="poke-modal"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '1040px', width: '96%', padding: '1.5rem', maxHeight: '92vh', overflowY: 'auto' }}
      >
        <button className="poke-modal-close" onClick={onClose} aria-label="Close modal">&times;</button>

        {/* Header */}
        <div style={{ marginBottom: '1rem', paddingRight: '2rem' }}>
          <div style={{ display: 'inline-block', padding: '2px 10px', borderRadius: '999px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.35rem' }}>
            Original Trading Card Studio
          </div>
          <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)' }}>
            ✨ Custom Card Creator {editingId ? `(Editing #${editingId})` : ''}
          </h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Design an original collectible card with custom artwork, save it to your Trainer profile, or order physical studio prints.
          </p>
        </div>

        {/* Step Navigation */}
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
          {[
            { num: 1 as const, label: '1. Template' },
            { num: 2 as const, label: '2. Upload & Crop' },
            { num: 3 as const, label: '3. Card Info' },
            { num: 4 as const, label: '4. Print Options' },
            { num: 5 as const, label: '5. Save & Order' }
          ].map(s => (
            <button
              key={s.num}
              type="button"
              className={`poke-btn poke-btn-sm ${step === s.num ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
              onClick={() => setStep(s.num)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div style={{
            padding: '0.7rem 0.9rem',
            borderRadius: '8px',
            marginBottom: '1rem',
            backgroundColor: feedback.ok ? 'var(--strength-bg)' : 'var(--weakness-bg)',
            color: feedback.ok ? 'var(--strength-text)' : 'var(--weakness-text)',
            border: `1px solid ${feedback.ok ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
            fontSize: '0.85rem',
            fontWeight: 700
          }}>
            {feedback.text}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(260px, 0.9fr)', gap: '1.5rem', alignItems: 'start' }}>
          {/* Left Form Steps */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {step === 1 && (
              <div>
                <h3 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  Step 1: Choose an Original Card Frame Template
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.65rem' }}>
                  {(options?.templates || []).map(tpl => {
                    const selected = templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl.id)}
                        style={{
                          textAlign: 'left',
                          padding: '0.75rem',
                          borderRadius: '10px',
                          border: selected ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                          backgroundColor: selected ? 'var(--accent-light)' : 'var(--well-bg)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.25rem'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <strong style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>{tpl.name}</strong>
                          <span style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: tpl.accentHex, border: '1px solid rgba(0,0,0,0.2)' }} />
                        </div>
                        <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>{tpl.subtitle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  Step 2: Upload & Position Card Artwork
                </h3>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Supported formats: PNG, JPG, WEBP up to 5 MB. Files are validated by server magic-byte inspection.
                </p>

                {!isAuthenticated && (
                  <div style={{ padding: '0.85rem', borderRadius: '8px', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '0.83rem', color: 'var(--text-main)', fontWeight: 600 }}>Sign in required to upload artwork to studio storage.</span>
                    <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" onClick={onOpenSignIn}>Sign In</button>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <label className="poke-btn poke-btn-primary poke-btn-sm" style={{ cursor: uploading ? 'not-allowed' : 'pointer' }}>
                    {uploading ? 'Uploading...' : uploadedImageUrl ? 'Replace Image' : 'Upload Artwork (PNG/JPG/WEBP)'}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                      onChange={handleFileSelected}
                      disabled={uploading}
                      style={{ display: 'none' }}
                    />
                  </label>

                  {uploadedImageUrl && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-secondary poke-btn-sm"
                      onClick={() => setUploadedImageUrl(null)}
                    >
                      Remove Image
                    </button>
                  )}
                </div>

                {uploadedImageUrl && (
                  <div style={{ padding: '0.9rem', borderRadius: '10px', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>Crop & Framing Controls</div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      Horizontal Position ({imageCropX}%)
                      <input type="range" min={0} max={100} value={imageCropX} onChange={e => setImageCropX(Number(e.target.value))} />
                    </label>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      Vertical Position ({imageCropY}%)
                      <input type="range" min={0} max={100} value={imageCropY} onChange={e => setImageCropY(Number(e.target.value))} />
                    </label>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      Zoom ({imageZoom.toFixed(2)}x)
                      <input type="range" min={1} max={3} step={0.05} value={imageZoom} onChange={e => setImageZoom(Number(e.target.value))} />
                    </label>
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  Step 3: Customize Card Information
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Card Name *</label>
                    <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} maxLength={80} value={cardName} onChange={e => setCardName(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Creature / Title</label>
                    <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} maxLength={80} value={creatureName} onChange={e => setCreatureName(e.target.value)} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.65rem' }}>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Element / Type</label>
                    <select className="poke-search-input" style={{ paddingLeft: '0.65rem' }} value={cardType} onChange={e => setCardType(e.target.value)}>
                      {CARD_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>HP</label>
                    <input type="number" min={0} max={9999} className="poke-search-input" style={{ paddingLeft: '0.65rem' }} value={hp} onChange={e => setHp(e.target.value)} placeholder="Optional" />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Attack</label>
                    <input type="number" min={0} max={9999} className="poke-search-input" style={{ paddingLeft: '0.65rem' }} value={attack} onChange={e => setAttack(e.target.value)} placeholder="Optional" />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Defense</label>
                    <input type="number" min={0} max={9999} className="poke-search-input" style={{ paddingLeft: '0.65rem' }} value={defense} onChange={e => setDefense(e.target.value)} placeholder="Optional" />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Rarity</label>
                    <select className="poke-search-input" style={{ paddingLeft: '0.65rem' }} value={rarity} onChange={e => setRarity(e.target.value)}>
                      {RARITIES.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Card Number</label>
                    <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} maxLength={30} value={cardNumber} onChange={e => setCardNumber(e.target.value)} placeholder="e.g. #001/100" />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Ability Name</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} maxLength={80} value={abilityName} onChange={e => setAbilityName(e.target.value)} placeholder="Leave blank if none" />
                </div>

                <div>
                  <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Ability Description</label>
                  <textarea className="poke-search-input" style={{ padding: '0.55rem 0.75rem', minHeight: '60px' }} maxLength={500} value={abilityDescription} onChange={e => setAbilityDescription(e.target.value)} />
                </div>

                <div>
                  <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Flavor Text</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} maxLength={300} value={flavorText} onChange={e => setFlavorText(e.target.value)} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Border Style</label>
                    <select className="poke-search-input" style={{ paddingLeft: '0.65rem' }} value={borderStyle} onChange={e => setBorderStyle(e.target.value)}>
                      {BORDER_STYLES.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Card Background</label>
                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                      <input type="color" value={cardBackground || '#F5EEDB'} onChange={e => setCardBackground(e.target.value)} style={{ height: '36px', width: '44px', border: 'none', background: 'none', cursor: 'pointer' }} />
                      <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setCardBackground('')}>Template</button>
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Text Color</label>
                    <input type="color" value={textColor || '#1E293B'} onChange={e => setTextColor(e.target.value)} style={{ display: 'block', height: '36px', width: '54px', border: 'none', background: 'none', cursor: 'pointer' }} />
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  Step 4: Studio Print Specifications
                </h3>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Card Size</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.35rem' }}>
                    {(options?.printSizes || []).map(s => (
                      <label key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.8rem', borderRadius: '8px', border: printSize === s.id ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)', backgroundColor: 'var(--well-bg)', cursor: 'pointer' }}>
                        <span>
                          <input type="radio" name="printSize" checked={printSize === s.id} onChange={() => setPrintSize(s.id)} style={{ marginRight: '8px' }} />
                          <strong>{s.label}</strong>
                        </span>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                          {s.surcharge > 0 ? `+${formatMoney(s.surcharge, 'USD')}` : 'Included'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Printing Material / Finish</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.35rem' }}>
                    {(options?.printFinishes || []).map(f => (
                      <label key={f.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.8rem', borderRadius: '8px', border: printFinish === f.id ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)', backgroundColor: 'var(--well-bg)', cursor: 'pointer' }}>
                        <div>
                          <input type="radio" name="printFinish" checked={printFinish === f.id} onChange={() => setPrintFinish(f.id)} style={{ marginRight: '8px' }} />
                          <strong>{f.label}</strong>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginLeft: '22px' }}>{f.description}</div>
                        </div>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                          {f.surcharge > 0 ? `+${formatMoney(f.surcharge, 'USD')}` : 'Included'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>Print Quantity:</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={quantity}
                    onChange={e => setQuantity(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
                    className="poke-search-input"
                    style={{ width: '90px', paddingLeft: '0.65rem' }}
                  />
                  <span style={{ marginLeft: 'auto', fontSize: '0.92rem', fontWeight: 800, color: 'var(--accent-primary)' }}>
                    Unit: {formatMoney(computedUnitPrice, 'USD')} • Subtotal: {formatMoney(computedUnitPrice * quantity, 'USD')}
                  </span>
                </div>
              </div>
            )}

            {step === 5 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  Step 5: Save Design & Order Custom Print
                </h3>
                <div style={{ padding: '0.9rem', borderRadius: '10px', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  <div><strong style={{ color: 'var(--text-main)' }}>Card:</strong> {cardName || 'Untitled'} ({cardType || 'Standard'})</div>
                  <div><strong style={{ color: 'var(--text-main)' }}>Template:</strong> {templateId} • <strong style={{ color: 'var(--text-main)' }}>Border:</strong> {borderStyle}</div>
                  <div><strong style={{ color: 'var(--text-main)' }}>Print Config:</strong> {printSize} • {printFinish} × {quantity}</div>
                  <div><strong style={{ color: 'var(--text-main)' }}>Calculated Total (Server Verified):</strong> <strong style={{ color: 'var(--accent-primary)' }}>{formatMoney(computedUnitPrice * quantity, 'USD')}</strong></div>
                </div>

                <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="poke-btn poke-btn-secondary"
                    disabled={busy}
                    onClick={() => void handleSaveCard()}
                  >
                    {busy ? 'Saving...' : editingId ? '💾 Update Saved Card' : '💾 Save Custom Card'}
                  </button>

                  {options?.customPrintedProduct && onAddCustomPrintToCart && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-primary"
                      disabled={busy}
                      onClick={() => void handleOrderCustomCard()}
                    >
                      {busy ? 'Processing...' : `🛒 Save & Add Printed Card (${formatMoney(computedUnitPrice * quantity, 'USD')})`}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Wizard Footer Next/Prev */}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.75rem', borderTop: '1px solid var(--border-color)' }}>
              <button
                type="button"
                className="poke-btn poke-btn-secondary poke-btn-sm"
                disabled={step === 1}
                onClick={() => setStep(prev => Math.max(1, prev - 1) as 1 | 2 | 3 | 4 | 5)}
              >
                ← Back
              </button>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="poke-btn poke-btn-secondary poke-btn-sm"
                  disabled={busy}
                  onClick={() => void handleSaveCard()}
                >
                  Save Draft
                </button>
                {step < 5 && (
                  <button
                    type="button"
                    className="poke-btn poke-btn-primary poke-btn-sm"
                    onClick={() => setStep(prev => Math.min(5, prev + 1) as 1 | 2 | 3 | 4 | 5)}
                  >
                    Next Step →
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Live Preview Column */}
          <div style={{
            padding: '1rem',
            borderRadius: '12px',
            backgroundColor: 'var(--well-bg)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.65rem'
          }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>
              Live Card Preview (2.5 × 3.5 Ratio)
            </div>
            <CustomCardPreview
              card={{
                cardName,
                creatureName,
                templateId,
                cardType,
                hp: hp.trim() !== '' ? Number(hp) : null,
                attack: attack.trim() !== '' ? Number(attack) : null,
                defense: defense.trim() !== '' ? Number(defense) : null,
                rarity,
                abilityName,
                abilityDescription,
                flavorText,
                cardNumber,
                cardBackground: cardBackground || null,
                borderStyle,
                textColor: textColor || null,
                uploadedImageUrl,
                imageCropX,
                imageCropY,
                imageZoom,
                printFinish
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import type { UserAddress, UserAddressUpsertPayload } from '../../types/ecommerce';
import { ecommerceApi } from '../../services/ecommerceApi';

interface AddressBookSectionProps {
  isAuthenticated: boolean;
}

export const AddressBookSection: React.FC<AddressBookSectionProps> = ({ isAuthenticated }) => {
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const loadAddresses = useCallback(async () => {
    if (!isAuthenticated) {
      setAddresses([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await ecommerceApi.getAddresses();
      setAddresses(list);
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Unable to load addresses.', ok: false });
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const openCreate = () => {
    setEditingId(null);
    setLabel('Home');
    setRecipientName('');
    setPhoneNumber('');
    setShippingAddress('');
    setIsDefault(addresses.length === 0);
    setFormOpen(true);
    setNotice(null);
  };

  const openEdit = (addr: UserAddress) => {
    setEditingId(addr.id);
    setLabel(addr.label);
    setRecipientName(addr.recipientName);
    setPhoneNumber(addr.phoneNumber);
    setShippingAddress(addr.shippingAddress);
    setIsDefault(addr.isDefault);
    setFormOpen(true);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const payload: UserAddressUpsertPayload = {
        label: label.trim() || 'Home',
        recipientName: recipientName.trim(),
        phoneNumber: phoneNumber.trim(),
        shippingAddress: shippingAddress.trim(),
        isDefault
      };
      if (editingId) {
        await ecommerceApi.updateAddress(editingId, payload);
        setNotice({ text: 'Address updated successfully.', ok: true });
      } else {
        await ecommerceApi.createAddress(payload);
        setNotice({ text: 'Saved new shipping address.', ok: true });
      }
      setFormOpen(false);
      await loadAddresses();
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Failed to save address.', ok: false });
    } finally {
      setBusy(false);
    }
  };

  const handleSetDefault = async (id: number) => {
    setBusy(true);
    try {
      await ecommerceApi.setDefaultAddress(id);
      await loadAddresses();
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Unable to update default address.', ok: false });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this saved address?')) return;
    setBusy(true);
    try {
      await ecommerceApi.deleteAddress(id);
      await loadAddresses();
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Unable to delete address.', ok: false });
    } finally {
      setBusy(false);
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
            📍 Saved Delivery Address Book ({addresses.length}/10)
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Save Home, Office, or alternate addresses for one-click selection at Checkout.
          </p>
        </div>

        <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" onClick={openCreate}>
          + Add Address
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

      {formOpen && (
        <form onSubmit={handleSubmit} style={{ padding: '1rem', marginBottom: '1rem', borderRadius: '10px', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
            {editingId ? 'Edit Saved Address' : 'New Delivery Address'}
          </strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.6rem' }}>
            <input className="poke-input" style={{ padding: '0.45rem 0.7rem', borderRadius: '6px' }} required maxLength={40} placeholder="Label (Home, Office...)" value={label} onChange={e => setLabel(e.target.value)} />
            <input className="poke-input" style={{ padding: '0.45rem 0.7rem', borderRadius: '6px' }} required minLength={2} maxLength={100} placeholder="Recipient Full Name" value={recipientName} onChange={e => setRecipientName(e.target.value)} />
            <input className="poke-input" style={{ padding: '0.45rem 0.7rem', borderRadius: '6px' }} required minLength={8} maxLength={25} placeholder="Phone Number" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} />
          </div>
          <textarea className="poke-input" style={{ padding: '0.45rem 0.7rem', borderRadius: '6px' }} required minLength={5} maxLength={500} rows={2} placeholder="Street, District, City, Postal Code..." value={shippingAddress} onChange={e => setShippingAddress(e.target.value)} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', cursor: 'pointer' }}>
              <input type="checkbox" checked={isDefault} onChange={e => setIsDefault(e.target.checked)} />
              Set as Default Address
            </label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setFormOpen(false)}>Cancel</button>
              <button type="submit" className="poke-btn poke-btn-primary poke-btn-sm" disabled={busy}>
                {busy ? 'Saving...' : 'Save Address'}
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading saved addresses...</div>
      ) : addresses.length === 0 ? (
        <div style={{ padding: '1.5rem', textAlign: 'center', backgroundColor: 'var(--well-bg)', borderRadius: '10px', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          No saved shipping addresses yet. Add one above or save directly during Checkout.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.85rem' }}>
          {addresses.map(a => (
            <div
              key={a.id}
              style={{
                padding: '0.9rem',
                borderRadius: '10px',
                backgroundColor: 'var(--well-bg)',
                border: a.isDefault ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>{a.label}</strong>
                {a.isDefault && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)' }}>
                    Default
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.83rem', fontWeight: 700, color: 'var(--text-main)' }}>
                {a.recipientName} • {a.phoneNumber}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                {a.shippingAddress}
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: 'auto', paddingTop: '0.5rem' }}>
                {!a.isDefault && (
                  <button type="button" className="pb-mini-btn" disabled={busy} onClick={() => void handleSetDefault(a.id)}>
                    Set Default
                  </button>
                )}
                <button type="button" className="pb-mini-btn" disabled={busy} onClick={() => openEdit(a)}>
                  Edit
                </button>
                <button type="button" className="pb-mini-btn" style={{ color: 'var(--weakness-text)' }} disabled={busy} onClick={() => void handleDelete(a.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

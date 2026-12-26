import React, { useState } from 'react';
import type { PaymentTransactionDto } from '../../types/order';
import { userOrdersApi, getUserErrorMessage } from '../../services/userOrdersApi';
import { formatMoney } from '../../services/adminOrdersApi';

interface PaymentSandboxModalProps {
  transaction: PaymentTransactionDto;
  orderCode: string;
  onClose: () => void;
  onCompleted: (updatedStatus: 'Paid' | 'Pending') => Promise<void> | void;
}

const PROVIDER_META: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  VNPAY: {
    label: 'VNPAY Sandbox Gateway',
    color: '#005BAA',
    bg: 'rgba(0, 91, 170, 0.10)',
    icon: '🏦'
  },
  MOMO: {
    label: 'MoMo E-Wallet Sandbox',
    color: '#A50064',
    bg: 'rgba(165, 0, 100, 0.10)',
    icon: '📱'
  },
  STRIPE: {
    label: 'Stripe Card Sandbox',
    color: '#635BFF',
    bg: 'rgba(99, 91, 255, 0.10)',
    icon: '💳'
  }
};

export const PaymentSandboxModal: React.FC<PaymentSandboxModalProps> = ({
  transaction,
  orderCode,
  onClose,
  onCompleted
}) => {
  const meta = PROVIDER_META[transaction.provider] || PROVIDER_META.VNPAY;
  const [bankCode, setBankCode] = useState('NCB');
  const [cardLast4, setCardLast4] = useState('4242');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const approxVnd = Math.round(transaction.amount * 25400);

  const handleSimulate = async (outcome: 'Succeeded' | 'Failed' | 'Cancelled') => {
    setBusy(true);
    setError(null);
    try {
      const res = await userOrdersApi.completeSandboxPayment({
        transactionCode: transaction.transactionCode,
        outcome,
        bankCode: transaction.provider === 'VNPAY' ? bankCode : undefined,
        cardLast4: transaction.provider === 'STRIPE' ? cardLast4 : undefined,
        failureReason:
          outcome === 'Failed'
            ? 'Sandbox simulation: Insufficient balance or card declined.'
            : outcome === 'Cancelled'
            ? 'Customer cancelled payment on sandbox screen.'
            : undefined
      });
      await onCompleted(res.orderPaymentStatus === 'Paid' ? 'Paid' : 'Pending');
      onClose();
    } catch (err: unknown) {
      setError(getUserErrorMessage(err, 'Không thể xử lý giao dịch sandbox.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
      onClick={() => !busy && onClose()}
    >
      <div
        className="poke-card"
        style={{
          width: '100%',
          maxWidth: '480px',
          padding: '1.5rem',
          borderRadius: 'var(--radius-lg)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          border: `2px solid ${meta.color}`
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.4rem' }}>{meta.icon}</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: 'var(--text-main)' }}>
                {meta.label}
              </h3>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                Test Mode • Zero real money charged
              </div>
            </div>
          </div>
          <button
            type="button"
            className="poke-btn poke-btn-secondary poke-btn-sm"
            disabled={busy}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            padding: '0.9rem 1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: meta.bg,
            border: `1px solid ${meta.color}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem'
          }}
        >
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Order #{orderCode} • {transaction.transactionCode}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: meta.color }}>
              {formatMoney(transaction.amount, transaction.currency)}
            </div>
            {transaction.provider !== 'STRIPE' && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                ≈ {approxVnd.toLocaleString('en-US')} VND (sandbox rate)
              </div>
            )}
          </div>
          <div
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '8px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #CBD5E1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.68rem',
              fontWeight: 800,
              color: '#0F172A',
              textAlign: 'center',
              padding: '4px'
            }}
          >
            {transaction.provider === 'STRIPE' ? 'VISA\n4242' : `SANDBOX\nQR`}
          </div>
        </div>

        {transaction.provider === 'VNPAY' && (
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
              Test Domestic Bank (VNPay Sandbox)
            </label>
            <select
              className="poke-input"
              style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px' }}
              value={bankCode}
              onChange={e => setBankCode(e.target.value)}
            >
              <option value="NCB">NCB — Card 9704198526191432198 (OTP: 123456)</option>
              <option value="VCB">Vietcombank Sandbox QR</option>
              <option value="TCB">Techcombank Sandbox QR</option>
            </select>
          </div>
        )}

        {transaction.provider === 'MOMO' && (
          <div style={{ fontSize: '0.82rem', padding: '0.75rem', borderRadius: '8px', backgroundColor: 'var(--well-bg)', color: 'var(--text-secondary)' }}>
            Test Wallet: <strong>0900 000 000</strong> • MoMo Sandbox QR Code ready for instant verification.
          </div>
        )}

        {transaction.provider === 'STRIPE' && (
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
              Stripe Sandbox Test Card
            </label>
            <select
              className="poke-input"
              style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px' }}
              value={cardLast4}
              onChange={e => setCardLast4(e.target.value)}
            >
              <option value="4242">4242 •••• •••• 4242 — Visa (Always Succeeds)</option>
              <option value="0002">4000 •••• •••• 0002 — Declined Test Card</option>
            </select>
          </div>
        )}

        {error && (
          <div style={{ padding: '0.6rem 0.85rem', borderRadius: '6px', backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', fontSize: '0.82rem', fontWeight: 700 }}>
            ⚠️ {error}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.25rem' }}>
          <button
            type="button"
            className="poke-btn poke-btn-primary"
            style={{ width: '100%', fontWeight: 800 }}
            disabled={busy}
            onClick={() => void handleSimulate('Succeeded')}
          >
            {busy ? 'Processing...' : `✅ Simulate ${transaction.provider} Payment Success`}
          </button>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <button
              type="button"
              className="poke-btn poke-btn-secondary poke-btn-sm"
              disabled={busy}
              onClick={() => void handleSimulate('Failed')}
            >
              ❌ Simulate Failure
            </button>
            <button
              type="button"
              className="poke-btn poke-btn-secondary poke-btn-sm"
              disabled={busy}
              onClick={() => void handleSimulate('Cancelled')}
            >
              ↩ Cancel Payment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import type { AdminOrderDashboard } from '../../types/order';
import { adminOrdersApi, formatMoney, formatVnDateTime, getAdminErrorMessage } from '../../services/adminOrdersApi';

export const AdminOrderDashboardView: React.FC = () => {
  const [data, setData] = useState<AdminOrderDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminOrdersApi.getDashboard();
      setData(res);
    } catch (err: unknown) {
      setError(getAdminErrorMessage(err, 'Không thể tải báo cáo thống kê đơn hàng.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem 1.5rem', color: 'var(--text-secondary)' }}>
        <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>⏳</div>
        <div style={{ fontSize: '1rem', fontWeight: 600 }}>Đang nạp số liệu thống kê đơn hàng...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        style={{
          padding: '2.5rem 1.5rem',
          textAlign: 'center',
          backgroundColor: 'var(--weakness-bg)',
          border: '1px solid var(--weakness-border)',
          borderRadius: 'var(--radius-lg)',
          color: 'var(--weakness-text)',
          maxWidth: '560px',
          margin: '2rem auto'
        }}
      >
        <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚠️</div>
        <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.2rem', fontWeight: 700 }}>
          Không thể kết nối API thống kê
        </h3>
        <p style={{ margin: '0 0 1.25rem', fontSize: '0.9rem', lineHeight: 1.5 }}>
          {error || 'Lỗi không xác định.'}
        </p>
        <button
          type="button"
          className="poke-btn poke-btn-primary"
          onClick={loadDashboard}
        >
          🔄 Thử lại
        </button>
      </div>
    );
  }

  const currencies = Object.keys(data.revenuesByCurrency || {});

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Top Banner: Timezone & Metadata */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          padding: '0.85rem 1.25rem',
          backgroundColor: 'var(--well-bg)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border-color)',
          fontSize: '0.82rem',
          color: 'var(--text-secondary)'
        }}
      >
        <div>
          <span>🌐 Múi giờ máy chủ Backend: </span>
          <strong style={{ color: 'var(--accent-primary)' }}>{data.timeWindow.timezone}</strong>
          <span> • Thời gian thống kê hiển thị: </span>
          <strong style={{ color: 'var(--text-main)' }}>Giờ Việt Nam (UTC+7)</strong>
          <span style={{ marginLeft: '0.5rem' }}>
            (Cập nhật lúc: {formatVnDateTime(data.timeWindow.calculatedAtUtc)})
          </span>
        </div>

        <button
          type="button"
          className="poke-btn poke-btn-secondary poke-btn-sm"
          onClick={loadDashboard}
          title="Tải lại số liệu mới nhất"
        >
          🔄 Làm mới dữ liệu
        </button>
      </div>

      {/* Primary Metrics: Overview Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        {/* Total Orders */}
        <div className="poke-card" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
            Tổng đơn hàng
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.35rem' }}>
            {data.totalOrders}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            Toàn bộ lịch sử hệ thống
          </div>
        </div>

        {/* Orders Today */}
        <div className="poke-card" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
            Đơn hôm nay (Today)
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '0.35rem' }}>
            {data.ordersToday}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            Tính từ 00:00 UTC hôm nay
          </div>
        </div>

        {/* Orders This Month */}
        <div className="poke-card" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
            Đơn trong tháng
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#3B82F6', marginTop: '0.35rem' }}>
            {data.ordersThisMonth}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            Từ đầu tháng hiện tại
          </div>
        </div>
      </div>

      {/* Breakdown Grids: Order Status & Payment Status */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
        {/* Order Status Breakdown */}
        <div className="poke-card" style={{ padding: '1.25rem' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
            📊 Trạng thái thực hiện đơn hàng
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', backgroundColor: 'var(--badge-pending-bg)', borderRadius: '6px' }}>
              <span style={{ fontWeight: 600, color: 'var(--badge-pending-text)' }}>Chờ xác nhận (Pending)</span>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--badge-pending-text)' }}>{data.orderStatusCounts['Pending'] || 0}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', backgroundColor: 'var(--badge-confirmed-bg)', borderRadius: '6px' }}>
              <span style={{ fontWeight: 600, color: 'var(--badge-confirmed-text)' }}>Đã xác nhận (Confirmed)</span>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--badge-confirmed-text)' }}>{data.orderStatusCounts['Confirmed'] || 0}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', backgroundColor: 'var(--badge-shipped-bg)', borderRadius: '6px' }}>
              <span style={{ fontWeight: 600, color: 'var(--badge-shipped-text)' }}>Đang giao hàng (Shipped)</span>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--badge-shipped-text)' }}>{data.orderStatusCounts['Shipped'] || 0}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', backgroundColor: 'var(--badge-delivered-bg)', borderRadius: '6px' }}>
              <span style={{ fontWeight: 600, color: 'var(--badge-delivered-text)' }}>Giao thành công (Delivered)</span>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--badge-delivered-text)' }}>{data.orderStatusCounts['Delivered'] || 0}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', backgroundColor: 'var(--badge-cancelled-bg)', borderRadius: '6px' }}>
              <span style={{ fontWeight: 600, color: 'var(--badge-cancelled-text)' }}>Đã hủy & Hoàn kho (Cancelled)</span>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--badge-cancelled-text)' }}>{data.orderStatusCounts['Cancelled'] || 0}</span>
            </div>
          </div>
        </div>

        {/* Payment Status Breakdown */}
        <div className="poke-card" style={{ padding: '1.25rem' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
            💳 Trạng thái thanh toán COD
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', backgroundColor: 'var(--badge-pending-bg)', borderRadius: '6px' }}>
              <span style={{ fontWeight: 600, color: 'var(--badge-pending-text)' }}>Chưa thanh toán (Pending)</span>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--badge-pending-text)' }}>{data.paymentStatusCounts['Pending'] || 0}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', backgroundColor: 'var(--badge-delivered-bg)', borderRadius: '6px' }}>
              <span style={{ fontWeight: 600, color: 'var(--badge-delivered-text)' }}>Đã thu tiền COD (Paid)</span>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--badge-delivered-text)' }}>{data.paymentStatusCounts['Paid'] || 0}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', backgroundColor: 'var(--badge-refunded-bg)', borderRadius: '6px' }}>
              <span style={{ fontWeight: 600, color: 'var(--badge-refunded-text)' }}>Đã ghi nhận hoàn tiền (Refunded)</span>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--badge-refunded-text)' }}>{data.paymentStatusCounts['Refunded'] || 0}</span>
            </div>

            <div style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: 'var(--well-bg)', borderRadius: '6px', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              📌 <strong>Quy tắc hạch toán:</strong> Doanh thu thực thu chỉ tính các đơn hàng đã thu tiền (Paid). Đơn hủy (Cancelled) hoặc chưa thanh toán hoàn toàn không được tính vào doanh thu.
            </div>
          </div>
        </div>
      </div>

      {/* Revenue Section by Currency (Separated - Never Mixed) */}
      <div>
        <div style={{ marginBottom: '1rem' }}>
          <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>
            💵 Báo cáo doanh thu theo tiền tệ (Currency Breakdown)
          </h3>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Quy định kế toán: Các đồng tiền (USD, VND...) được thống kê độc lập theo từng tài khoản tiền tệ, không cộng dồn.
          </p>
        </div>

        {currencies.length === 0 ? (
          <div className="poke-card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Chưa có phát sinh đơn hàng có thanh toán trong hệ thống.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
            {currencies.map(cur => {
              const rev = data.revenuesByCurrency[cur];
              return (
                <div
                  key={cur}
                  className="poke-card"
                  style={{
                    padding: '1.5rem',
                    borderRadius: 'var(--radius-lg)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                    boxShadow: 'var(--shadow-card)'
                  }}
                >
                  {/* Currency Badge Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span
                        style={{
                          fontSize: '0.85rem',
                          fontWeight: 800,
                          padding: '4px 10px',
                          borderRadius: '6px',
                          backgroundColor: cur === 'VND' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(59, 130, 246, 0.12)',
                          color: cur === 'VND' ? 'var(--accent-primary)' : '#2563EB',
                          border: `1px solid ${cur === 'VND' ? 'var(--accent-primary)' : '#3B82F6'}`
                        }}
                      >
                        {cur}
                      </span>
                      <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
                        {cur === 'VND' ? 'Việt Nam Đồng' : (cur === 'USD' ? 'Đô la Mỹ' : cur)}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {rev.paidOrderCount} đơn Paid • {rev.refundedOrderCount} đơn Refund
                    </div>
                  </div>

                  {/* Financial Breakdown */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0.75rem', backgroundColor: 'var(--well-bg)', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                      <span>Tổng tiền đã thu (Gross):</span>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                        {formatMoney(rev.grossRevenue, cur)}
                      </span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                      <span>Khấu trừ hoàn tiền (Refunded):</span>
                      <span style={{ fontWeight: 600, color: 'var(--badge-refunded-text)' }}>
                        - {formatMoney(rev.refundedAmount, cur)}
                      </span>
                    </div>
                  </div>

                  {/* Net Revenue */}
                  <div
                    style={{
                      borderTop: '1px solid var(--border-color)',
                      paddingTop: '0.85rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                        Doanh thu thực thu (Net)
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        (Gross - Refunded)
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: '1.45rem',
                        fontWeight: 800,
                        color: rev.netRevenue >= 0 ? 'var(--badge-delivered-text)' : 'var(--weakness-text)'
                      }}
                    >
                      {formatMoney(rev.netRevenue, cur)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

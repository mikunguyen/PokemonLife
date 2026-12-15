import React, { useState, useEffect, useCallback } from 'react';
import type { User } from '../../types/auth';
import type {
  AdminOrderListItem,
  AdminOrderDetail,
  AdminOrderFilters,
  OrderStatus
} from '../../types/order';
import {
  adminOrdersApi,
  AdminApiError,
  getAdminErrorMessage,
  formatVnDateTime,
  formatMoney,
  getOrderStatusBadge,
  getPaymentStatusBadge
} from '../../services/adminOrdersApi';
import { AdminOrderDetailModal } from './AdminOrderDetailModal';
import { AdminOrderDashboardView } from './AdminOrderDashboard';

interface AdminOrdersPageProps {
  currentUser: User | null;
  onNavigateToStore?: () => void;
  onOpenSignInModal?: () => void;
}

export const AdminOrdersPage: React.FC<AdminOrdersPageProps> = ({
  currentUser,
  onNavigateToStore,
  onOpenSignInModal
}) => {
  // Sub-navigation view: 'list' or 'dashboard'
  const [activeSubView, setActiveSubView] = useState<'list' | 'dashboard'>('list');

  // Order list state
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters state
  const [orderCode, setOrderCode] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [orderStatus, setOrderStatus] = useState('All');
  const [paymentStatus, setPaymentStatus] = useState('All');
  const [paymentMethod, setPaymentMethod] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest');

  // Detail Modal state
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<AdminOrderDetail | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [isUpdatingAction, setIsUpdatingAction] = useState(false);

  // Toast feedback state
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // Load orders list
  const loadOrders = useCallback(async () => {
    if (currentUser?.role !== 'Admin') return;
    setLoading(true);
    setError(null);
    try {
      const filters: AdminOrderFilters = {
        page,
        pageSize,
        orderCode: orderCode.trim() || undefined,
        recipientName: recipientName.trim() || undefined,
        phoneNumber: phoneNumber.trim() || undefined,
        orderStatus: orderStatus !== 'All' ? orderStatus : undefined,
        paymentStatus: paymentStatus !== 'All' ? paymentStatus : undefined,
        paymentMethod: paymentMethod !== 'All' ? paymentMethod : undefined,
        fromDate: fromDate.trim() || undefined,
        toDate: toDate.trim() || undefined,
        sortBy
      };

      const res = await adminOrdersApi.getOrders(filters);
      setOrders(res.orders || []);
      setTotalCount(res.totalCount || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: unknown) {
      setOrders([]);
      setError(getAdminErrorMessage(err, 'Không thể tải danh sách đơn hàng.'));
    } finally {
      setLoading(false);
    }
  }, [currentUser, page, pageSize, orderCode, recipientName, phoneNumber, orderStatus, paymentStatus, paymentMethod, fromDate, toDate, sortBy]);

  useEffect(() => {
    if (activeSubView === 'list') {
      loadOrders();
    }
  }, [loadOrders, activeSubView]);

  // Handle open order detail
  const handleOpenDetail = async (id: number) => {
    setDetailLoading(true);
    try {
      const detail = await adminOrdersApi.getOrderDetail(id);
      setSelectedOrderDetail(detail);
      setIsDetailOpen(true);
    } catch (err: unknown) {
      showToast(getAdminErrorMessage(err, 'Không thể tải chi tiết đơn hàng.'), 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  // Handle status update from modal
  const handleUpdateStatus = async (id: number, status: OrderStatus, reason?: string) => {
    setIsUpdatingAction(true);
    try {
      const updated = await adminOrdersApi.updateOrderStatus(id, { status, reason });
      setSelectedOrderDetail(updated);
      showToast(`Đã chuyển trạng thái đơn hàng #${updated.orderCode} sang ${status}!`);
      // Refresh list
      loadOrders();
    } catch (err: unknown) {
      if (err instanceof AdminApiError && err.status === 409) {
        try {
          const fresh = await adminOrdersApi.getOrderDetail(id);
          setSelectedOrderDetail(fresh);
          loadOrders();
        } catch {
          // Ignore refresh error when handling conflict
        }
      }
      showToast(getAdminErrorMessage(err, 'Cập nhật trạng thái thất bại.'), 'error');
      throw err;
    } finally {
      setIsUpdatingAction(false);
    }
  };

  // Handle individual SellerOrder status update from modal
  const handleUpdateSellerOrderStatus = async (orderId: number, sellerOrderId: number, status: OrderStatus, reason?: string) => {
    setIsUpdatingAction(true);
    try {
      const updated = await adminOrdersApi.updateSellerOrderStatus(orderId, sellerOrderId, { status, reason });
      setSelectedOrderDetail(updated);
      showToast(`Đã cập nhật kiện hàng thuộc đơn #${updated.orderCode} sang ${status}!`);
      loadOrders();
    } catch (err: unknown) {
      showToast(getAdminErrorMessage(err, 'Cập nhật trạng thái kiện hàng thất bại.'), 'error');
      throw err;
    } finally {
      setIsUpdatingAction(false);
    }
  };

  // Handle payment update from modal
  const handleUpdatePayment = async (id: number, payStatus: 'Paid' | 'Refunded') => {
    setIsUpdatingAction(true);
    try {
      const updated = await adminOrdersApi.updatePaymentStatus(id, { paymentStatus: payStatus });
      setSelectedOrderDetail(updated);
      showToast(`Đã cập nhật trạng thái thanh toán đơn #${updated.orderCode} sang ${payStatus}!`);
      // Refresh list
      loadOrders();
    } catch (err: unknown) {
      if (err instanceof AdminApiError && err.status === 409) {
        try {
          const fresh = await adminOrdersApi.getOrderDetail(id);
          setSelectedOrderDetail(fresh);
          loadOrders();
        } catch {
          // Ignore refresh error when handling conflict
        }
      }
      showToast(getAdminErrorMessage(err, 'Cập nhật thanh toán thất bại.'), 'error');
      throw err;
    } finally {
      setIsUpdatingAction(false);
    }
  };

  // Reset filters
  const handleResetFilters = () => {
    setOrderCode('');
    setRecipientName('');
    setPhoneNumber('');
    setOrderStatus('All');
    setPaymentStatus('All');
    setPaymentMethod('All');
    setFromDate('');
    setToDate('');
    setSortBy('newest');
    setPage(1);
  };

  // 1. Guard check: Administrator access only
  if (!currentUser || currentUser.role !== 'Admin') {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '4rem 1.5rem',
          backgroundColor: 'var(--card-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          maxWidth: '540px',
          margin: '3rem auto',
          boxShadow: 'var(--shadow-card)'
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: 'var(--weakness-bg)',
            color: 'var(--weakness-text)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.25rem',
            fontSize: '1.8rem'
          }}
        >
          🔒
        </div>
        <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 0.5rem' }}>
          Yêu cầu quyền Quản trị viên (Admin)
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: '1.5', margin: '0 0 1.5rem' }}>
          Khu vực Quản lý đơn hàng (Admin Order Management) chỉ dành cho người dùng có vai trò Admin. Vui lòng đăng nhập với tài khoản hợp lệ.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          {onNavigateToStore && (
            <button
              type="button"
              className="poke-btn poke-btn-secondary"
              onClick={onNavigateToStore}
            >
              Quay lại cửa hàng
            </button>
          )}
          {onOpenSignInModal && (
            <button
              type="button"
              className="poke-btn poke-btn-primary"
              onClick={onOpenSignInModal}
            >
              Đăng nhập với quyền Admin
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '1.5rem 1rem 3rem' }}>
      {/* Toast Feedback Notification */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            backgroundColor: toastMessage.type === 'success' ? '#047857' : '#B91C1C',
            color: '#FFFFFF',
            padding: '0.85rem 1.4rem',
            borderRadius: 'var(--radius-md)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
            zIndex: 1200,
            fontSize: '0.9rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            animation: 'fadeIn 0.2s ease'
          }}
        >
          <span>{toastMessage.type === 'success' ? '✓' : '⚠️'}</span>
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '1.6rem' }}>📦</span>
            <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Quản lý Đơn hàng PokémonLife
            </h1>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                padding: '2px 8px',
                borderRadius: '4px',
                backgroundColor: 'var(--accent-light)',
                color: 'var(--accent-primary)'
              }}
            >
              ADMIN PORTAL
            </span>
          </div>
          <p style={{ margin: '0.35rem 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Theo dõi, xử lý luồng đơn hàng COD, đối soát thanh toán và xem báo cáo tài chính độc lập theo tiền tệ.
          </p>
        </div>

        {/* Sub-view Toggle */}
        <div
          style={{
            display: 'inline-flex',
            backgroundColor: 'var(--well-bg)',
            padding: '4px',
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--border-color)'
          }}
        >
          <button
            type="button"
            className="poke-btn"
            style={{
              padding: '0.45rem 1.15rem',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.85rem',
              fontWeight: 700,
              backgroundColor: activeSubView === 'list' ? 'var(--accent-primary)' : 'transparent',
              color: activeSubView === 'list' ? '#FFFFFF' : 'var(--text-secondary)',
              border: 'none',
              transition: 'all 0.15s ease'
            }}
            onClick={() => setActiveSubView('list')}
          >
            📋 Danh sách đơn hàng
          </button>
          <button
            type="button"
            className="poke-btn"
            style={{
              padding: '0.45rem 1.15rem',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.85rem',
              fontWeight: 700,
              backgroundColor: activeSubView === 'dashboard' ? 'var(--accent-primary)' : 'transparent',
              color: activeSubView === 'dashboard' ? '#FFFFFF' : 'var(--text-secondary)',
              border: 'none',
              transition: 'all 0.15s ease'
            }}
            onClick={() => setActiveSubView('dashboard')}
          >
            📊 Thống kê & Doanh thu
          </button>
        </div>
      </div>

      {/* VIEW 1: DASHBOARD VIEW */}
      {activeSubView === 'dashboard' && <AdminOrderDashboardView />}

      {/* VIEW 2: ORDERS LIST & FILTERS */}
      {activeSubView === 'list' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Filter Bar Card */}
          <div
            className="poke-card"
            style={{
              padding: '1.25rem',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-main)', textTransform: 'uppercase' }}>
                🔍 Bộ lọc & Tìm kiếm đơn hàng
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="poke-btn poke-btn-secondary poke-btn-sm"
                  onClick={handleResetFilters}
                  title="Xóa toàn bộ bộ lọc về mặc định"
                >
                  Đặt lại bộ lọc
                </button>
                <button
                  type="button"
                  className="poke-btn poke-btn-primary poke-btn-sm"
                  onClick={() => { setPage(1); loadOrders(); }}
                >
                  Áp dụng lọc
                </button>
              </div>
            </div>

            {/* Filter Inputs Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
              {/* OrderCode Search */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Mã đơn hàng (OrderCode)
                </label>
                <input
                  type="text"
                  className="poke-input"
                  style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px' }}
                  placeholder="VD: ORD-..."
                  value={orderCode}
                  onChange={(e) => setOrderCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
                />
              </div>

              {/* RecipientName Search */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Tên người nhận
                </label>
                <input
                  type="text"
                  className="poke-input"
                  style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px' }}
                  placeholder="VD: Ash, Misty..."
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
                />
              </div>

              {/* PhoneNumber Search */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Số điện thoại
                </label>
                <input
                  type="text"
                  className="poke-input"
                  style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px' }}
                  placeholder="VD: 09..."
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
                />
              </div>

              {/* OrderStatus Filter */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Trạng thái đơn
                </label>
                <select
                  className="poke-select"
                  style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px' }}
                  value={orderStatus}
                  onChange={(e) => { setOrderStatus(e.target.value); setPage(1); }}
                >
                  <option value="All">Tất cả trạng thái</option>
                  <option value="Pending">Chờ xác nhận (Pending)</option>
                  <option value="Confirmed">Đã xác nhận (Confirmed)</option>
                  <option value="Shipped">Đang giao hàng (Shipped)</option>
                  <option value="Delivered">Đã giao thành công (Delivered)</option>
                  <option value="Cancelled">Đã hủy (Cancelled)</option>
                </select>
              </div>

              {/* PaymentStatus Filter */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Trạng thái thanh toán
                </label>
                <select
                  className="poke-select"
                  style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px' }}
                  value={paymentStatus}
                  onChange={(e) => { setPaymentStatus(e.target.value); setPage(1); }}
                >
                  <option value="All">Tất cả thanh toán</option>
                  <option value="Pending">Chưa thanh toán (Pending)</option>
                  <option value="Paid">Đã thu tiền COD (Paid)</option>
                  <option value="Refunded">Đã hoàn tiền (Refunded)</option>
                </select>
              </div>

              {/* PaymentMethod Filter */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Phương thức thanh toán
                </label>
                <select
                  className="poke-select"
                  style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px' }}
                  value={paymentMethod}
                  onChange={(e) => { setPaymentMethod(e.target.value); setPage(1); }}
                >
                  <option value="All">Tất cả phương thức</option>
                  <option value="COD">COD (Thanh toán khi nhận hàng)</option>
                </select>
              </div>

              {/* Date from */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Từ ngày
                </label>
                <input
                  type="date"
                  className="poke-input"
                  style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px' }}
                  value={fromDate}
                  onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
                />
              </div>

              {/* Date to */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Đến ngày
                </label>
                <input
                  type="date"
                  className="poke-input"
                  style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px' }}
                  value={toDate}
                  onChange={(e) => { setToDate(e.target.value); setPage(1); }}
                />
              </div>

              {/* Sort By */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Sắp xếp
                </label>
                <select
                  className="poke-select"
                  style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px' }}
                  value={sortBy}
                  onChange={(e) => { setSortBy(e.target.value as 'newest' | 'oldest'); setPage(1); }}
                >
                  <option value="newest">Mới nhất trước (Newest)</option>
                  <option value="oldest">Cũ nhất trước (Oldest)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Orders Table Card */}
          <div
            className="poke-card"
            style={{
              padding: 0,
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--border-color)',
              overflow: 'hidden'
            }}
          >
            {/* Table Header Bar */}
            <div
              style={{
                padding: '1rem 1.25rem',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                backgroundColor: 'var(--well-bg)',
                flexWrap: 'wrap',
                gap: '0.5rem'
              }}
            >
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Hiển thị {orders.length} / {totalCount} đơn hàng
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Mỗi trang:</span>
                <select
                  className="poke-select"
                  style={{ padding: '0.25rem 0.5rem', fontSize: '0.82rem', borderRadius: '4px' }}
                  value={pageSize}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                >
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                </select>
              </div>
            </div>

            {/* Error Banner */}
            {error && (
              <div
                style={{
                  padding: '1.5rem',
                  backgroundColor: 'var(--weakness-bg)',
                  color: 'var(--weakness-text)',
                  textAlign: 'center',
                  fontSize: '0.9rem',
                  fontWeight: 600
                }}
              >
                ⚠️ {error}
                <div style={{ marginTop: '0.5rem' }}>
                  <button type="button" className="poke-btn poke-btn-sm" onClick={loadOrders}>
                    Thử lại
                  </button>
                </div>
              </div>
            )}

            {/* Loading State */}
            {loading && (
              <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', color: 'var(--text-secondary)' }}>
                <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>⏳</div>
                <div style={{ fontWeight: 600 }}>Đang nạp danh sách đơn hàng...</div>
              </div>
            )}

            {/* Empty State */}
            {!loading && !error && orders.length === 0 && (
              <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', color: 'var(--text-secondary)' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📭</div>
                <h3 style={{ margin: '0 0 0.35rem', color: 'var(--text-main)', fontSize: '1.15rem' }}>
                  Không tìm thấy đơn hàng nào
                </h3>
                <p style={{ margin: 0, fontSize: '0.88rem' }}>
                  Thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh lại các điều kiện lọc.
                </p>
              </div>
            )}

            {/* Orders Table */}
            {!loading && !error && orders.length > 0 && (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '0.85rem 1rem' }}>Mã đơn hàng</th>
                      <th style={{ padding: '0.85rem 1rem' }}>Người nhận & SĐT</th>
                      <th style={{ padding: '0.85rem 1rem' }}>Tài khoản đặt</th>
                      <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>Tổng tiền</th>
                      <th style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>Trạng thái đơn</th>
                      <th style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>Thanh toán</th>
                      <th style={{ padding: '0.85rem 1rem' }}>Thời gian (UTC+7)</th>
                      <th style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((ord, idx) => {
                      const oBadge = getOrderStatusBadge(ord.orderStatus);
                      const pBadge = getPaymentStatusBadge(ord.paymentStatus);

                      return (
                        <tr
                          key={ord.id}
                          style={{
                            borderBottom: idx < orders.length - 1 ? '1px solid var(--border-color)' : 'none',
                            backgroundColor: idx % 2 === 0 ? 'var(--card-bg)' : 'var(--well-bg)',
                            transition: 'background-color 0.15s ease'
                          }}
                        >
                          {/* OrderCode */}
                          <td style={{ padding: '0.85rem 1rem', fontWeight: 800, color: 'var(--accent-primary)', whiteSpace: 'nowrap' }}>
                            <div>#{ord.orderCode}</div>
                            {(ord.sellerOrderCount ?? 0) > 1 && (
                              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', marginTop: '2px' }}>
                                {ord.sellerOrderCount} kiện{(ord.cancelledSubOrderCount ?? 0) > 0 ? ` (${ord.cancelledSubOrderCount} hủy)` : ''}
                              </div>
                            )}
                          </td>

                          {/* Recipient & Phone */}
                          <td style={{ padding: '0.85rem 1rem' }}>
                            <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{ord.recipientName}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{ord.phoneNumber}</div>
                          </td>

                          {/* Account User */}
                          <td style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                            {ord.user ? (
                              <div>
                                <strong style={{ color: 'var(--text-main)' }}>{ord.user.username}</strong>
                                <div style={{ fontSize: '0.75rem' }}>#{ord.user.id}</div>
                              </div>
                            ) : (
                              <span>User #{ord.userId}</span>
                            )}
                          </td>

                          {/* Total Amount */}
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 800, color: 'var(--text-main)' }}>
                            {formatMoney(ord.totalAmount, ord.currency)}
                          </td>

                          {/* OrderStatus Badge */}
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 'var(--radius-full)',
                                backgroundColor: oBadge.bg,
                                color: oBadge.text,
                                border: `1px solid ${oBadge.border}`,
                                display: 'inline-block',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {oBadge.label}
                            </span>
                          </td>

                          {/* PaymentStatus Badge */}
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 'var(--radius-full)',
                                backgroundColor: pBadge.bg,
                                color: pBadge.text,
                                border: `1px solid ${pBadge.border}`,
                                display: 'inline-block',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {pBadge.label}
                            </span>
                          </td>

                          {/* CreatedAt */}
                          <td style={{ padding: '0.85rem 1rem', fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                            {formatVnDateTime(ord.createdAt)}
                          </td>

                          {/* Actions */}
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                            <button
                              type="button"
                              className="poke-btn poke-btn-secondary poke-btn-sm"
                              onClick={() => handleOpenDetail(ord.id)}
                              disabled={detailLoading}
                              title="Xem chi tiết đơn hàng và xử lý"
                            >
                              Chi tiết 🔍
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div
                style={{
                  padding: '1rem 1.25rem',
                  borderTop: '1px solid var(--border-color)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: 'var(--well-bg)',
                  flexWrap: 'wrap',
                  gap: '0.75rem'
                }}
              >
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Trang {page} / {totalPages} (Tổng số: {totalCount} đơn)
                </div>

                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button
                    type="button"
                    className="poke-btn poke-btn-secondary poke-btn-sm"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage(prev => Math.max(1, prev - 1))}
                  >
                    ← Trước
                  </button>

                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pNum = i + 1;
                    if (totalPages > 5 && page > 3) {
                      pNum = page - 3 + i;
                      if (pNum > totalPages) pNum = totalPages - (4 - i);
                    }
                    if (pNum <= 0) return null;

                    return (
                      <button
                        key={pNum}
                        type="button"
                        className={`poke-btn poke-btn-sm ${page === pNum ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
                        style={{ minWidth: '32px' }}
                        disabled={loading}
                        onClick={() => setPage(pNum)}
                      >
                        {pNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    className="poke-btn poke-btn-secondary poke-btn-sm"
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
                  >
                    Sau →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      <AdminOrderDetailModal
        order={selectedOrderDetail}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        onUpdateStatus={handleUpdateStatus}
        onUpdateSellerOrderStatus={handleUpdateSellerOrderStatus}
        onUpdatePayment={handleUpdatePayment}
        isUpdating={isUpdatingAction}
      />
    </div>
  );
};

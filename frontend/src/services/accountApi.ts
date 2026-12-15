import type { UserProfile, UpdateProfileData, ChangePasswordData } from '../types/account';

const API_BASE = '/api/account';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let errorDetail = `HTTP ${res.status}: ${res.statusText}`;
    try {
      const json = await res.json();
      if (json && json.message) {
        errorDetail = json.message;
      }
    } catch {}
    throw new Error(errorDetail);
  }
  return res.json() as Promise<T>;
}

export const accountApi = {
  /**
   * Lấy thông tin hồ sơ tài khoản hiện tại.
   */
  async getProfile(): Promise<UserProfile> {
    const res = await fetch(`${API_BASE}/profile`, {
      method: 'GET',
      credentials: 'include'
    });
    return handleResponse<UserProfile>(res);
  },

  /**
   * Cập nhật thông tin hồ sơ (DisplayName, Bio, Email).
   */
  async updateProfile(data: UpdateProfileData): Promise<UserProfile> {
    const res = await fetch(`${API_BASE}/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      credentials: 'include',
      body: JSON.stringify(data)
    });
    const updated = await handleResponse<UserProfile>(res);
    // Cập nhật thông tin user toàn app nếu email hoặc display name thay đổi
    window.dispatchEvent(new CustomEvent('pokemonlife_profile_updated', { detail: updated }));
    return updated;
  },

  /**
   * Đổi mật khẩu tài khoản hiện tại.
   */
  async changePassword(data: ChangePasswordData): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      credentials: 'include',
      body: JSON.stringify(data)
    });
    return handleResponse<{ message: string }>(res);
  }
};

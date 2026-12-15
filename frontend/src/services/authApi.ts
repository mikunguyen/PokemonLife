import type { User, LoginCredentials, RegisterData, AuthStatus } from '../types/auth';

const API_BASE = '/api/auth';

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

export const authApi = {
  /**
   * Lấy thông tin phiên đăng nhập hiện tại từ HttpOnly Cookie.
   */
  async getMe(): Promise<User | null> {
    try {
      const res = await fetch(`${API_BASE}/me`, {
        method: 'GET',
        credentials: 'include'
      });
      const data = await handleResponse<AuthStatus>(res);
      return data.isAuthenticated && data.user ? data.user : null;
    } catch (err) {
      console.warn('Could not check current auth session:', err);
      return null;
    }
  },

  /**
   * Đăng nhập tài khoản và nhận cookie HttpOnly an toàn từ backend.
   */
  async login(credentials: LoginCredentials): Promise<User> {
    const res = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      credentials: 'include',
      body: JSON.stringify(credentials)
    });
    const data = await handleResponse<{ message: string; user: User }>(res);
    window.dispatchEvent(new CustomEvent('pokemonlife_auth_changed', { detail: data.user }));
    return data.user;
  },

  /**
   * Đăng xuất và hủy bỏ cookie xác thực.
   */
  async logout(): Promise<void> {
    try {
      await fetch(`${API_BASE}/logout`, {
        method: 'POST',
        headers: {
          'X-Requested-With': 'XMLHttpRequest'
        },
        credentials: 'include'
      });
    } finally {
      window.dispatchEvent(new CustomEvent('pokemonlife_auth_changed', { detail: null }));
    }
  },

  /**
   * Đăng ký tài khoản người dùng mới.
   */
  async register(data: RegisterData): Promise<User> {
    const res = await fetch(`${API_BASE}/register`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      credentials: 'include',
      body: JSON.stringify(data)
    });
    const result = await handleResponse<{ message: string; user: User }>(res);
    return result.user;
  }
};

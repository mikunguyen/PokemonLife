export type UserRole = 'Admin' | 'User';

export interface User {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  isAuthenticated: boolean;
  lastLoginAt?: string;
  isApprovedSeller?: boolean;
  sellerStatus?: string | null;
  sellerSlug?: string | null;
}

export interface LoginCredentials {
  usernameOrEmail: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterData {
  username: string;
  email: string;
  password: string;
}

export interface AuthStatus {
  isAuthenticated: boolean;
  user: User | null;
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  displayName: string | null;
  bio: string | null;
  role: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface UpdateProfileData {
  displayName?: string | null;
  bio?: string | null;
  email?: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

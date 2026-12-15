import type {
  CustomCardOptionsResponse,
  CustomCardDesign,
  CustomCardUpsertPayload,
  AdminCustomCardItem
} from '../types/customCard';

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const parsed = (await res.json()) as { message?: string; error?: string };
      if (parsed?.message) message = parsed.message;
      else if (parsed?.error) message = parsed.error;
    } catch {
      // Ignore parse error
    }
    if (res.status === 401) {
      message = 'Vui lòng đăng nhập để sử dụng Custom Card Creator.';
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const customCardsApi = {
  async getOptions(): Promise<CustomCardOptionsResponse> {
    return apiRequest<CustomCardOptionsResponse>('/api/custom-cards/options');
  },

  async uploadImage(file: File): Promise<{ uploadedImageUrl: string; fileName: string; contentType: string; sizeBytes: number }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/custom-cards/upload-image', {
      method: 'POST',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: formData,
      credentials: 'include'
    });

    if (!res.ok) {
      let message = `Upload failed (${res.status})`;
      try {
        const parsed = (await res.json()) as { message?: string };
        if (parsed?.message) message = parsed.message;
      } catch {
        // Ignore parse error
      }
      if (res.status === 401) {
        message = 'Vui lòng đăng nhập để tải ảnh thẻ lên.';
      }
      throw new Error(message);
    }

    return res.json() as Promise<{ uploadedImageUrl: string; fileName: string; contentType: string; sizeBytes: number }>;
  },

  async getMyCards(): Promise<CustomCardDesign[]> {
    return apiRequest<CustomCardDesign[]>('/api/custom-cards/my');
  },

  async getCardById(id: number): Promise<CustomCardDesign> {
    return apiRequest<CustomCardDesign>(`/api/custom-cards/${id}`);
  },

  async createCard(payload: CustomCardUpsertPayload): Promise<CustomCardDesign> {
    return apiRequest<CustomCardDesign>('/api/custom-cards', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async updateCard(id: number, payload: CustomCardUpsertPayload): Promise<CustomCardDesign> {
    return apiRequest<CustomCardDesign>(`/api/custom-cards/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async duplicateCard(id: number): Promise<CustomCardDesign> {
    return apiRequest<CustomCardDesign>(`/api/custom-cards/${id}/duplicate`, {
      method: 'POST'
    });
  },

  async deleteCard(id: number): Promise<{ message: string; id: number }> {
    return apiRequest<{ message: string; id: number }>(`/api/custom-cards/${id}`, {
      method: 'DELETE'
    });
  },

  async reportCard(id: number, reason: string, details?: string): Promise<{ message: string; reportCode: string }> {
    return apiRequest<{ message: string; reportCode: string }>(`/api/custom-cards/${id}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason, details: details || null })
    });
  },

  async adminGetCustomCards(params?: { status?: string; reportedOnly?: boolean; search?: string }): Promise<AdminCustomCardItem[]> {
    const q = new URLSearchParams();
    if (params?.status && params.status !== 'All') q.set('status', params.status);
    if (params?.reportedOnly) q.set('reportedOnly', 'true');
    if (params?.search?.trim()) q.set('search', params.search.trim());
    return apiRequest<AdminCustomCardItem[]>(`/api/admin/custom-cards?${q.toString()}`);
  },

  async adminModerateCustomCard(
    id: number,
    action: 'Disable' | 'Enable' | 'DismissReports',
    adminNote?: string
  ): Promise<{ message: string; card: CustomCardDesign }> {
    return apiRequest<{ message: string; card: CustomCardDesign }>(`/api/admin/custom-cards/${id}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ action, adminNote: adminNote || null })
    });
  }
};

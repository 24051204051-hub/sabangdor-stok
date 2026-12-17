import { API_CONFIG } from '../config/apiConfig';
import type {
  RecommendationResponse,
  RecordTransactionInput,
  SaveItemInput,
  StockItem,
  StockTransaction,
} from '../types/stock';

export class ApiError extends Error {
  status: number;
  data?: Record<string, unknown>;

  constructor(message: string, status = 500, data?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

let inMemoryAuthToken: string | null = null;

function ensureOnline(simulateOffline: boolean): void {
  if (simulateOffline || !navigator.onLine) {
    throw new ApiError('Koneksi internet terputus. Gagal menghubungi server.', 0);
  }
}

async function requestApi<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number; requireAuth?: boolean } = {}
): Promise<T> {
  const { timeoutMs = 10000, requireAuth = true, ...fetchOptions } = options;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((fetchOptions.headers as Record<string, string>) || {}),
    };

    if (requireAuth && inMemoryAuthToken) {
      headers.Authorization = `Bearer ${inMemoryAuthToken}`;
    }

    const res = await fetch(`${API_CONFIG.API_BASE_URL}${path}`, {
      ...fetchOptions,
      signal: controller.signal,
      headers,
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw new ApiError(
        typeof data.message === 'string'
          ? data.message
          : `Gagal memproses permintaan (${res.status})`,
        res.status,
        data
      );
    }
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Server terlalu lama merespons. Periksa koneksi lalu coba lagi.', 0);
    }
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 0);
  } finally {
    clearTimeout(timeout);
  }
}

export const stockApi = {
  simulateAiDown: false,
  simulateOffline: false,

  setAuthToken(token: string | null): void {
    inMemoryAuthToken = token;
  },

  hasAuthToken(): boolean {
    return Boolean(inMemoryAuthToken);
  },

  async getAuthStatus(): Promise<{ pinConfigured: boolean; envControlled: boolean }> {
    ensureOnline(this.simulateOffline);
    return requestApi('/auth/status', { requireAuth: false });
  },

  async setupPin(pin: string): Promise<{ valid: boolean; sessionToken?: string; message?: string }> {
    ensureOnline(this.simulateOffline);
    return requestApi('/auth/setup-pin', {
      method: 'POST',
      requireAuth: false,
      body: JSON.stringify({ pin }),
    });
  },

  async verifyPin(pin: string): Promise<{ valid: boolean; sessionToken?: string; message?: string }> {
    ensureOnline(this.simulateOffline);
    return requestApi('/auth/verify-pin', {
      method: 'POST',
      requireAuth: false,
      body: JSON.stringify({ pin }),
    });
  },

  async getStocks(): Promise<{ items: StockItem[] }> {
    ensureOnline(this.simulateOffline);
    return requestApi('/stocks');
  },

  async saveItem(
    payload: SaveItemInput,
    editId: string | null = null
  ): Promise<{ success: boolean; item: StockItem }> {
    ensureOnline(this.simulateOffline);
    return requestApi(editId ? `/items/${encodeURIComponent(editId)}` : '/items', {
      method: editId ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
  },

  async recordTransaction(
    input: RecordTransactionInput
  ): Promise<{ success: boolean; item: StockItem; transaction: StockTransaction }> {
    ensureOnline(this.simulateOffline);
    return requestApi('/transactions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getTransactions(): Promise<{ transactions: StockTransaction[] }> {
    ensureOnline(this.simulateOffline);
    return requestApi('/transactions');
  },

  async getRecommendations(): Promise<RecommendationResponse> {
    if (this.simulateAiDown) {
      throw new ApiError('Layanan AI sedang tidak terjangkau.', 503);
    }
    ensureOnline(this.simulateOffline);
    return requestApi('/recommendations', {
      method: 'POST',
      timeoutMs: API_CONFIG.AI_TIMEOUT_MS,
      body: JSON.stringify({}),
    });
  },

  async resetDemoData(): Promise<{ success: boolean }> {
    ensureOnline(this.simulateOffline);
    return requestApi('/demo/reset', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
};

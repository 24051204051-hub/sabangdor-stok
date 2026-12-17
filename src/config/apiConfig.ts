/**
 * Konfigurasi Koneksi Front-End Sabangdor Stok
 *
 * Seluruh endpoint berkomunikasi dengan Back-End Express (`server.ts`)
 * sesuai dokumen docs/API_CONTRACT.md.
 */
export const API_CONFIG = {
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL || '/api',
  AI_TIMEOUT_MS: 20000,
} as const;

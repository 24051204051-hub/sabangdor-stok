export type ItemCategory = 'Bahan Baku' | 'Packaging' | 'Operasional';

export type TransactionType = 'MASUK' | 'SISA';

export type TabKey = 'dashboard' | 'history' | 'items' | 'guide';

export type StockFilter = 'ALL' | 'LOW' | ItemCategory;

export interface StockItem {
  id: string;
  name: string;
  category: ItemCategory;
  unit: string;
  minStock: number;
  stokAwal: number;
  masuk: number;
  keluar: number;
  stokAkhir: number;
  /** Tanggal buku stok harian (YYYY-MM-DD, WIB). Berganti otomatis tiap hari. */
  tanggal: string;
  updatedAt: string;
}

export interface StockTransaction {
  id: string;
  itemId: string;
  itemName: string;
  unit: string;
  type: TransactionType;
  amount: number;
  stokKeluarSetelah: number;
  stokAkhirSetelah: number;
  recorderName: string;
  outlet: string;
  anomalyConfirmed: boolean;
  createdAt: string;
}

export interface RecommendationHighlight {
  id: string;
  name: string;
  suggestion: string;
  currentStock: number;
  minStock: number;
  unit: string;
}

export interface RecommendationResponse {
  source: 'ai-gemini' | 'ai-demo' | 'fallback';
  isDemoData: boolean;
  generatedAt?: string;
  summary: string;
  highlights: RecommendationHighlight[];
}

export interface RecordTransactionInput {
  itemId: string;
  type: TransactionType;
  amount: number;
  recorderName: string;
  outlet: string;
  confirmAnomaly?: boolean;
}

export interface SaveItemInput {
  name: string;
  category: ItemCategory;
  unit: string;
  minStock: number;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

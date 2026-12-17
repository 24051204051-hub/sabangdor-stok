import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ItemCategory, StockItem, StockTransaction, TransactionType } from '../src/types/stock';

/**
 * Penyimpanan Supabase (PostgreSQL) untuk Sabangdor Stok.
 * Dipakai otomatis jika SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY diisi di env.
 * Kunci service_role HANYA boleh ada di server (jangan pernah di Front-End).
 */

export interface StoredSettings {
  pinHash: string | null;
  pinSalt: string | null;
  sessionSecret?: string;
  seeded: boolean;
}

interface ItemRow {
  id: string;
  name: string;
  category: string;
  unit: string;
  min_stock: number;
  stok_awal: number;
  masuk: number;
  keluar: number;
  stok_akhir: number;
  tanggal: string;
  sort_order: number;
  updated_at: string;
}

interface TransactionRow {
  id: string;
  item_id: string;
  item_name: string;
  unit: string;
  type: string;
  amount: number;
  stok_keluar_setelah: number;
  stok_akhir_setelah: number;
  recorder_name: string;
  outlet: string;
  anomaly_confirmed: boolean;
  created_at: string;
}

const PAGE_SIZE = 1000; // batas baris default Supabase per request

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    (process.env.SUPABASE_URL || '').trim() && (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
  );
}

/** Hanya untuk pengujian otomatis: ganti klien Supabase dengan tiruan. */
export function __setSupabaseClientForTests(c: unknown): void {
  client = c as SupabaseClient;
}

function getClient(): SupabaseClient {
  if (!client) {
    client = createClient(
      process.env.SUPABASE_URL!.trim(),
      process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return client;
}

function fail(action: string, error: { message: string } | null): never {
  throw new Error(`[supabase] Gagal ${action}: ${error?.message ?? 'tidak diketahui'}`);
}

function toIso(ts: string): string {
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? ts : d.toISOString();
}

function rowToItem(r: ItemRow): StockItem {
  return {
    id: r.id,
    name: r.name,
    category: r.category as ItemCategory,
    unit: r.unit,
    minStock: Number(r.min_stock),
    stokAwal: Number(r.stok_awal),
    masuk: Number(r.masuk),
    keluar: Number(r.keluar),
    stokAkhir: Number(r.stok_akhir),
    tanggal: String(r.tanggal).slice(0, 10),
    updatedAt: toIso(r.updated_at),
  };
}

function itemToRow(i: StockItem, sortOrder: number): ItemRow {
  return {
    id: i.id,
    name: i.name,
    category: i.category,
    unit: i.unit,
    min_stock: i.minStock,
    stok_awal: i.stokAwal,
    masuk: i.masuk,
    keluar: i.keluar,
    stok_akhir: i.stokAkhir,
    tanggal: i.tanggal,
    sort_order: sortOrder,
    updated_at: i.updatedAt,
  };
}

function rowToTx(r: TransactionRow): StockTransaction {
  return {
    id: r.id,
    itemId: r.item_id,
    itemName: r.item_name,
    unit: r.unit,
    type: r.type as TransactionType,
    amount: Number(r.amount),
    stokKeluarSetelah: Number(r.stok_keluar_setelah),
    stokAkhirSetelah: Number(r.stok_akhir_setelah),
    recorderName: r.recorder_name,
    outlet: r.outlet,
    anomalyConfirmed: Boolean(r.anomaly_confirmed),
    createdAt: toIso(r.created_at),
  };
}

function txToRow(t: StockTransaction): TransactionRow {
  return {
    id: t.id,
    item_id: t.itemId,
    item_name: t.itemName,
    unit: t.unit,
    type: t.type,
    amount: t.amount,
    stok_keluar_setelah: t.stokKeluarSetelah,
    stok_akhir_setelah: t.stokAkhirSetelah,
    recorder_name: t.recorderName,
    outlet: t.outlet,
    anomaly_confirmed: t.anomalyConfirmed,
    created_at: t.createdAt,
  };
}

async function fetchAll<T>(table: string, orderBy: string, ascending: boolean): Promise<T[]> {
  const sb = getClient();
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await sb
      .from(table)
      .select('*')
      .order(orderBy, { ascending })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) fail(`membaca tabel ${table}`, error);
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

export interface SupabaseSnapshot {
  settings: StoredSettings;
  items: StockItem[];
  transactions: StockTransaction[];
}

export async function loadFromSupabase(): Promise<SupabaseSnapshot> {
  const sb = getClient();
  const { data: settingRows, error } = await sb.from('app_settings').select('key, value');
  if (error) {
    fail(
      'membaca app_settings (sudah menjalankan supabase/schema.sql di SQL Editor?)',
      error
    );
  }
  const map = new Map((settingRows ?? []).map((r: { key: string; value: string | null }) => [r.key, r.value]));
  const [itemRows, txRows] = await Promise.all([
    fetchAll<ItemRow>('items', 'sort_order', true),
    fetchAll<TransactionRow>('transactions', 'created_at', false),
  ]);
  return {
    settings: {
      pinHash: map.get('pin_hash') ?? null,
      pinSalt: map.get('pin_salt') ?? null,
      sessionSecret: map.get('session_secret') ?? undefined,
      seeded: map.get('seeded') === 'true',
    },
    items: itemRows.map(rowToItem),
    transactions: txRows.map(rowToTx),
  };
}

/**
 * Simpan hanya bagian yang berubah dibanding `before` (hasil load sebelumnya):
 * item/transaksi baru & berubah di-upsert, yang hilang (mis. reset data) dihapus.
 */
export async function saveToSupabase(after: SupabaseSnapshot, before: SupabaseSnapshot): Promise<void> {
  const sb = getClient();

  // 1. Pengaturan
  const settingPairs: Array<[string, string | null | undefined, string | null | undefined]> = [
    ['pin_hash', after.settings.pinHash, before.settings.pinHash],
    ['pin_salt', after.settings.pinSalt, before.settings.pinSalt],
    ['session_secret', after.settings.sessionSecret, before.settings.sessionSecret],
    ['seeded', String(after.settings.seeded), String(before.settings.seeded)],
  ];
  const changedSettings = settingPairs
    .filter(([, a, b]) => (a ?? null) !== (b ?? null))
    .map(([key, value]) => ({ key, value: value ?? null }));
  if (changedSettings.length > 0) {
    const { error } = await sb.from('app_settings').upsert(changedSettings);
    if (error) fail('menyimpan pengaturan', error);
  }

  // 2. Hapus transaksi yang sudah tidak ada (sebelum item, karena relasi)
  const afterTxIds = new Set(after.transactions.map((t) => t.id));
  const removedTx = before.transactions.filter((t) => !afterTxIds.has(t.id)).map((t) => t.id);
  for (let i = 0; i < removedTx.length; i += 200) {
    const { error } = await sb.from('transactions').delete().in('id', removedTx.slice(i, i + 200));
    if (error) fail('menghapus transaksi lama', error);
  }

  // 3. Item: hapus yang hilang, upsert yang baru/berubah
  const afterItemIds = new Set(after.items.map((i) => i.id));
  const removedItems = before.items.filter((i) => !afterItemIds.has(i.id)).map((i) => i.id);
  if (removedItems.length > 0) {
    const { error } = await sb.from('items').delete().in('id', removedItems);
    if (error) fail('menghapus item lama', error);
  }
  const beforeItems = new Map(before.items.map((i, idx) => [i.id, JSON.stringify(itemToRow(i, idx))]));
  const changedItems = after.items
    .map((i, idx) => itemToRow(i, idx))
    .filter((row) => beforeItems.get(row.id) !== JSON.stringify(row));
  if (changedItems.length > 0) {
    const { error } = await sb.from('items').upsert(changedItems);
    if (error) fail('menyimpan item', error);
  }

  // 4. Transaksi baru/berubah
  const beforeTx = new Map(before.transactions.map((t) => [t.id, JSON.stringify(txToRow(t))]));
  const changedTx = after.transactions
    .map(txToRow)
    .filter((row) => beforeTx.get(row.id) !== JSON.stringify(row));
  for (let i = 0; i < changedTx.length; i += 500) {
    const { error } = await sb.from('transactions').upsert(changedTx.slice(i, i + 500));
    if (error) fail('menyimpan transaksi', error);
  }
}

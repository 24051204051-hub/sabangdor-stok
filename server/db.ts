import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import type { ItemCategory, StockItem, StockTransaction } from '../src/types/stock';
import { createServerSeed } from './seed.ts';
import {
  isSupabaseConfigured,
  loadFromSupabase,
  saveToSupabase,
  type SupabaseSnapshot,
} from './supabaseStore.ts';

/** true jika memakai Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY terisi). */
export const USING_SUPABASE = isSupabaseConfigured();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// DATA_DIR bisa diarahkan ke volume/disk permanen saat deploy (mis. Railway/Render/Cloud Run volume)
// agar data tidak hilang ketika server di-restart atau di-deploy ulang.
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '..', 'data');
const DB_PATH = path.resolve(DATA_DIR, 'sabangdor-db.json');

/** Zona waktu bisnis: tanggal stok harian mengikuti WIB. */
export const BUSINESS_TZ = 'Asia/Jakarta';

export interface DatabaseSchema {
  auth: {
    pinHash: string | null;
    pinSalt: string | null;
  };
  /** Rahasia penanda sesi yang disimpan permanen agar login tidak hilang setiap server restart. */
  sessionSecret?: string;
  items: StockItem[];
  transactions: StockTransaction[];
}

const VALID_CATEGORIES: ItemCategory[] = ['Bahan Baku', 'Packaging', 'Operasional'];

/** Tanggal hari ini (YYYY-MM-DD) menurut WIB. */
export function todayBusinessDate(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function toNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? round3(n) : fallback;
}

/** Merapikan item lama/rusak agar semua kolom angka valid dan tanggal stok terisi. */
function normalizeItem(raw: Partial<StockItem>): StockItem | null {
  if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  const updatedAt =
    typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))
      ? raw.updatedAt
      : new Date().toISOString();
  const stokAwal = Math.max(0, toNum(raw.stokAwal));
  const masuk = Math.max(0, toNum(raw.masuk));
  const keluar = Math.max(0, toNum(raw.keluar));
  const stokAkhir = Math.max(0, toNum(raw.stokAkhir, round3(stokAwal + masuk - keluar)));
  return {
    id: raw.id,
    name: raw.name,
    category: VALID_CATEGORIES.includes(raw.category as ItemCategory)
      ? (raw.category as ItemCategory)
      : 'Bahan Baku',
    unit: typeof raw.unit === 'string' && raw.unit ? raw.unit : 'pcs',
    minStock: Math.max(0, toNum(raw.minStock)),
    stokAwal,
    masuk,
    keluar,
    stokAkhir,
    tanggal:
      typeof raw.tanggal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.tanggal)
        ? raw.tanggal
        : todayBusinessDate(new Date(updatedAt)),
    updatedAt,
  };
}

/**
 * Tutup buku harian: jika item masih memakai tanggal kemarin (atau lebih lama),
 * stok akhir kemarin menjadi stok awal hari ini, lalu masuk & keluar direset ke 0.
 * Tanpa ini, kolom Masuk/Keluar terus menumpuk sejak hari pertama dan rumus
 * Keluar = Awal + Masuk − Sisa menjadi salah setelah hari pertama.
 */
export function rollOverItem(item: StockItem, today = todayBusinessDate()): boolean {
  if (item.tanggal >= today) return false;
  item.stokAwal = item.stokAkhir;
  item.masuk = 0;
  item.keluar = 0;
  item.tanggal = today;
  return true;
}

function normalizeDatabase(parsed: Partial<DatabaseSchema>): DatabaseSchema {
  const items = (parsed.items ?? [])
    .map((i) => normalizeItem(i))
    .filter((i): i is StockItem => i !== null);
  return {
    auth: {
      pinHash: parsed.auth?.pinHash ?? null,
      pinSalt: parsed.auth?.pinSalt ?? null,
    },
    sessionSecret: parsed.sessionSecret,
    items,
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
  };
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function writeFileAtomic(db: DatabaseSchema): Promise<void> {
  await ensureDataDir();
  const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  await fs.rename(tmpPath, DB_PATH);
}

async function loadFromDisk(): Promise<DatabaseSchema> {
  await ensureDataDir();
  let content: string | null = null;
  try {
    content = await fs.readFile(DB_PATH, 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }

  if (content !== null) {
    try {
      const parsed = JSON.parse(content) as Partial<DatabaseSchema>;
      if (Array.isArray(parsed.items) && Array.isArray(parsed.transactions)) {
        return normalizeDatabase(parsed);
      }
      throw new Error('Struktur database tidak sesuai.');
    } catch (err) {
      // Jangan pernah menimpa data lama diam-diam: simpan salinan file rusak dulu.
      const backupPath = `${DB_PATH}.rusak-${Date.now()}.json`;
      await fs.copyFile(DB_PATH, backupPath).catch(() => {});
      console.error(
        `[db] File database tidak terbaca (${(err as Error).message}). Salinan disimpan di ${backupPath}, database dibuat ulang dari data contoh.`
      );
    }
  }

  const seed = createServerSeed();
  const initialDb: DatabaseSchema = {
    auth: { pinHash: null, pinSalt: null },
    items: seed.items,
    transactions: seed.transactions,
  };
  await writeFileAtomic(initialDb);
  return initialDb;
}

// ---------------------------------------------------------------------------
// Lapisan penyimpanan: Supabase (jika dikonfigurasi) atau file JSON lokal.
// ---------------------------------------------------------------------------

interface Loaded {
  db: DatabaseSchema;
  /** Salinan kondisi Supabase saat dibaca, untuk menghitung perubahan saat simpan. */
  before?: SupabaseSnapshot;
}

function toSnapshot(db: DatabaseSchema): SupabaseSnapshot {
  return {
    settings: {
      pinHash: db.auth.pinHash,
      pinSalt: db.auth.pinSalt,
      sessionSecret: db.sessionSecret,
      seeded: true,
    },
    items: db.items,
    transactions: db.transactions,
  };
}

async function loadStore(): Promise<Loaded> {
  if (!USING_SUPABASE) return { db: await loadFromDisk() };

  const snap = await loadFromSupabase();
  if (!snap.settings.seeded) {
    // Pertama kali terhubung ke database kosong → isi 17 item data contoh.
    const seed = createServerSeed();
    const db: DatabaseSchema = {
      auth: { pinHash: snap.settings.pinHash, pinSalt: snap.settings.pinSalt },
      sessionSecret: snap.settings.sessionSecret,
      items: snap.items.length > 0 ? snap.items : seed.items,
      transactions: snap.items.length > 0 ? snap.transactions : seed.transactions,
    };
    await saveToSupabase(toSnapshot(db), snap);
    return { db, before: structuredClone(toSnapshot(db)) };
  }

  const db = normalizeDatabase({
    auth: { pinHash: snap.settings.pinHash, pinSalt: snap.settings.pinSalt },
    sessionSecret: snap.settings.sessionSecret,
    items: snap.items,
    transactions: snap.transactions,
  });
  return { db, before: structuredClone(toSnapshot(db)) };
}

async function saveStore(loaded: Loaded): Promise<void> {
  if (USING_SUPABASE && loaded.before) {
    await saveToSupabase(toSnapshot(loaded.db), loaded.before);
    loaded.before = structuredClone(toSnapshot(loaded.db));
    return;
  }
  await writeFileAtomic(loaded.db);
}

/**
 * Antrean tunggal untuk SEMUA akses database. Sebelumnya hanya proses tulis yang
 * diantrekan, sehingga dua pencatatan yang masuk bersamaan (mis. dua outlet)
 * membaca data yang sama lalu saling menimpa (lost update). Sekarang baca–ubah–tulis
 * berjalan bergiliran.
 */
let queue: Promise<unknown> = Promise.resolve();

function runExclusive<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => {});
  return next;
}

/** Baca database (sudah termasuk tutup buku harian otomatis). */
export function readDatabase(): Promise<DatabaseSchema> {
  return runExclusive(async () => {
    const loaded = await loadStore();
    const today = todayBusinessDate();
    let changed = false;
    for (const item of loaded.db.items) {
      if (rollOverItem(item, today)) changed = true;
    }
    if (changed) await saveStore(loaded);
    return loaded.db;
  });
}

/**
 * Baca → ubah → simpan secara atomik. Fungsi `mutate` boleh mengembalikan nilai
 * apa pun; perubahan pada `db` disimpan setelah fungsi selesai tanpa error.
 */
export function updateDatabase<T>(mutate: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  return runExclusive(async () => {
    const loaded = await loadStore();
    const today = todayBusinessDate();
    for (const item of loaded.db.items) rollOverItem(item, today);
    const result = await mutate(loaded.db);
    await saveStore(loaded);
    return result;
  });
}

/** Ambil rahasia sesi permanen (dibuat sekali lalu disimpan di database). */
export async function getOrCreateSessionSecret(): Promise<string> {
  const db = await readDatabase();
  if (db.sessionSecret) return db.sessionSecret;
  return updateDatabase((d) => {
    if (!d.sessionSecret) d.sessionSecret = crypto.randomBytes(32).toString('hex');
    return d.sessionSecret;
  });
}

export function hashPin(pin: string, salt = crypto.randomBytes(16).toString('hex')): {
  hash: string;
  salt: string;
} {
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPinHash(pin: string, storedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(pin, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function safeEqualStrings(a: string, b: string): boolean {
  // Bandingkan hash agar panjang selalu sama (tidak membocorkan panjang PIN lewat timing)
  const hashA = crypto.createHash('sha256').update(a, 'utf-8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf-8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

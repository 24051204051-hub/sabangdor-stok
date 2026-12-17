import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  getOrCreateSessionSecret,
  hashPin,
  readDatabase,
  round3,
  safeEqualStrings,
  todayBusinessDate,
  updateDatabase,
  USING_SUPABASE,
  verifyPinHash,
} from './server/db.ts';
import { createServerSeed } from './server/seed.ts';
import type { ItemCategory, StockItem, StockTransaction, TransactionType } from './src/types/stock.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION =
  process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
// Diisi saat server start: dari env SESSION_SECRET, atau rahasia permanen di database
// (sebelumnya dibuat acak setiap restart sehingga semua pengguna ter-logout).
let SESSION_SECRET = '';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 jam

// Batasi tebakan PIN: 5 kali salah → dikunci 5 menit per alamat IP.
const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCK_MS = 1000 * 60 * 5;
const pinAttempts = new Map<string, { fails: number; lockedUntil: number }>();

function getPinLock(ip: string): number {
  const entry = pinAttempts.get(ip);
  if (!entry) return 0;
  if (entry.lockedUntil && Date.now() < entry.lockedUntil) return entry.lockedUntil - Date.now();
  if (entry.lockedUntil && Date.now() >= entry.lockedUntil) pinAttempts.delete(ip);
  return 0;
}

function registerPinFailure(ip: string): void {
  const entry = pinAttempts.get(ip) ?? { fails: 0, lockedUntil: 0 };
  entry.fails += 1;
  if (entry.fails >= PIN_MAX_ATTEMPTS) {
    entry.lockedUntil = Date.now() + PIN_LOCK_MS;
    entry.fails = 0;
  }
  pinAttempts.set(ip, entry);
}

/** Bungkus handler async agar error tidak membuat server crash / request menggantung. */
function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch((err) => {
      console.error('[api]', err);
      if (!res.headersSent) {
        res.status(500).json({
          error: 'SERVER_ERROR',
          message: 'Terjadi kesalahan di server. Silakan coba lagi.',
        });
      }
    });
  };
}

class HttpError extends Error {
  status: number;
  body: Record<string, unknown>;
  constructor(status: number, body: Record<string, unknown>) {
    super(String(body.message ?? 'Error'));
    this.status = status;
    this.body = body;
  }
}

interface RecommendationHighlightOut {
  id: string;
  name: string;
  currentStock: number;
  minStock: number;
  unit: string;
  suggestion: string;
}

/** Pastikan respons layanan AI (eksternal/Gemini) selalu sesuai kontrak Front-End. */
function normalizeRecommendation(raw: unknown, source: string) {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const highlights: RecommendationHighlightOut[] = Array.isArray(data.highlights)
    ? data.highlights
        .filter((h): h is Record<string, unknown> => Boolean(h) && typeof h === 'object')
        .map((h, idx) => ({
          id: String(h.id ?? `rec-${idx}`),
          name: String(h.name ?? '-'),
          currentStock: Number(h.currentStock) || 0,
          minStock: Number(h.minStock) || 0,
          unit: String(h.unit ?? ''),
          suggestion: String(h.suggestion ?? ''),
        }))
        .slice(0, 6)
    : [];
  const summary = typeof data.summary === 'string' ? data.summary.trim() : '';
  if (!summary) throw new Error('Respons layanan AI tidak memuat ringkasan.');
  return {
    source: typeof data.source === 'string' ? data.source : source,
    isDemoData: data.isDemoData === undefined ? true : Boolean(data.isDemoData),
    generatedAt:
      typeof data.generatedAt === 'string' ? data.generatedAt : new Date().toISOString(),
    summary,
    highlights,
  };
}

const ALLOWED_CATEGORIES = new Set<ItemCategory>([
  'Bahan Baku',
  'Packaging',
  'Operasional',
]);

function issueSessionToken(): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('hex');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  if (!expStr || !nonce || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${expStr}.${nonce}`)
    .digest('hex');
  return safeEqualStrings(sig, expectedSig);
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !verifySessionToken(token)) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Sesi telah berakhir atau belum terautentikasi. Silakan masukkan PIN.',
    });
    return;
  }
  next();
}

function parseNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? Math.round(val * 1000) / 1000 : null;
  }
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(',', '.');
    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? Math.round(num * 1000) / 1000 : null;
  }
  return null;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada environment server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callExternalAiService(
  serviceUrl: string,
  items: StockItem[],
  transactions: StockTransaction[]
) {
  const parsedUrl = new URL(serviceUrl);
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('AI_SERVICE_URL harus menggunakan http atau https.');
  }
  const controller = new AbortController();
  // 15 detik: panggilan Gemini di layanan AE butuh ~5,7 detik dan Google mewajibkan batas minimal 10 detik.
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(parsedUrl.toString(), {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, transactions }),
    });
    if (!res.ok) {
      throw new Error(`Layanan AI eksternal merespons ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

function validateItemBody(body: Record<string, unknown> | undefined) {
  const name = String(body?.name ?? '').trim().replace(/\s+/g, ' ');
  const category = String(body?.category ?? '').trim() as ItemCategory;
  const unit = String(body?.unit ?? '').trim();
  const minStock = parseNumber(body?.minStock);

  if (!name || name.length > 120) {
    throw new HttpError(400, { message: 'Nama item wajib diisi (maks 120 karakter).' });
  }
  if (!ALLOWED_CATEGORIES.has(category)) {
    throw new HttpError(400, { message: 'Kategori tidak valid.' });
  }
  if (!unit || unit.length > 30) {
    throw new HttpError(400, { message: 'Satuan wajib diisi (maks 30 karakter).' });
  }
  if (minStock === null || minStock < 0) {
    throw new HttpError(400, { message: 'Batas minimum harus berupa angka >= 0.' });
  }
  return { name, category, unit, minStock };
}

function sendHttpError(res: Response, err: unknown): boolean {
  if (err instanceof HttpError) {
    res.status(err.status).json(err.body);
    return true;
  }
  return false;
}

async function generateGeminiRecommendation(
  items: StockItem[],
  recentTransactions: StockTransaction[]
) {
  const lowItems = items.filter((i) => i.stokAkhir < i.minStock);

  const stockSummaryText = items
    .map(
      (i) =>
        `- [${i.id}] ${i.name} (${i.category}): stokAwal=${i.stokAwal}, masuk=${i.masuk}, keluar=${i.keluar}, stokAkhir=${i.stokAkhir} ${i.unit}, minStock=${i.minStock} ${i.unit}`
    )
    .join('\n');

  const recentTxText =
    recentTransactions.length > 0
      ? recentTransactions
          .map(
            (tx) =>
              `- ${tx.itemName}: ${tx.type} ${tx.amount} ${tx.unit} oleh ${tx.recorderName} (${tx.outlet})`
          )
          .join('\n')
      : 'Belum ada transaksi tambahan hari ini.';

  const prompt = `Analisis kondisi stok operasional UMKM Dimsum Mentai Sabangdor (3 outlet terpusat) berdasarkan data saat ini.
Waktu analisis: ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}

Data Item Stok Saat Ini:
${stockSummaryText}

Aktivitas Pencatatan Terbaru:
${recentTxText}

Tugas Anda:
1. Buat "summary" (maksimal 2-3 kalimat, bahasa Indonesia natural dan praktis untuk owner bernama Michelle) yang merangkum kondisi stok terkini, item yang paling mendesak dibeli, dan saran belanja singkat.
2. Buat daftar "highlights" (maksimal 6 item yang paling perlu diperhatikan, utamakan item dengan stokAkhir < minStock). Gunakan "id", "name", "currentStock", "minStock", "unit" yang persis sama dengan data input, dan tulis "suggestion" singkat 1 kalimat.`;

  const ai = getAiClient();
  // Model pertama dicoba dua kali (retry) sebelum beralih ke model cadangan yang lebih ringan.
  const modelsToTry = ['gemini-4-hydrogen', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
  let responseText = '';
  let lastError: unknown;

  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    const modelName = modelsToTry[attempt];
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction:
            'Anda adalah analis stok operasional UMKM Dimsum Mentai Sabangdor. Gunakan angka persis dari input dan jawab dalam JSON valid berbahasa Indonesia.',
          thinkingConfig: {
            thinkingLevel:
              modelName === 'gemini-3.1-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              highlights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    currentStock: { type: Type.NUMBER },
                    minStock: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                    suggestion: { type: Type.STRING },
                  },
                  required: ['id', 'name', 'currentStock', 'minStock', 'unit', 'suggestion'],
                },
              },
            },
            required: ['summary', 'highlights'],
          },
        },
      });
      responseText = (response.text ?? '').trim();
      if (responseText) break;
    } catch (err) {
      lastError = err;
      if (attempt < modelsToTry.length - 1) {
        await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
      }
    }
  }

  if (!responseText) {
    throw lastError instanceof Error ? lastError : new Error('Model AI tidak memberikan jawaban.');
  }

  const parsed = JSON.parse(responseText) as Record<string, unknown>;
  if (typeof parsed.summary !== 'string' || !parsed.summary.trim()) {
    parsed.summary =
      lowItems.length > 0
        ? `Terdapat ${lowItems.length} item di bawah batas minimum yang perlu segera dibeli.`
        : 'Seluruh item terpantau aman di atas batas minimum.';
  }
  return normalizeRecommendation({ ...parsed, source: 'ai-gemini', isDemoData: true }, 'ai-gemini');
}

async function startServer() {
  SESSION_SECRET = (process.env.SESSION_SECRET || '').trim() || (await getOrCreateSessionSecret());

  const app = express();
  // Agar req.ip benar saat berjalan di balik proxy hosting (Cloud Run, Render, dsb.)
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, today: todayBusinessDate(), database: USING_SUPABASE ? 'supabase' : 'json' });
  });

  // Cek apakah PIN sudah disetel lewat env atau setup awal
  app.get(
    '/api/auth/status',
    asyncHandler(async (_req, res) => {
      const db = await readDatabase();
      const envPin = (process.env.SHARED_PIN || '').trim();
      const pinConfigured = Boolean(envPin || (db.auth.pinHash && db.auth.pinSalt));
      res.json({ pinConfigured, envControlled: Boolean(envPin) });
    })
  );

  // Setup PIN pertama kali (terkunci otomatis setelah PIN dibuat atau jika SHARED_PIN aktif)
  app.post(
    '/api/auth/setup-pin',
    asyncHandler(async (req, res) => {
      const envPin = (process.env.SHARED_PIN || '').trim();
      const pin = String(req.body?.pin ?? '').trim();
      if (!envPin && !/^\d{4,8}$/.test(pin)) {
        res.status(400).json({
          error: 'INVALID_PIN_FORMAT',
          message: 'PIN harus terdiri dari 4 hingga 8 digit angka.',
        });
        return;
      }

      const created = await updateDatabase((db) => {
        if (envPin || (db.auth.pinHash && db.auth.pinSalt)) return false;
        const { hash, salt } = hashPin(pin);
        db.auth = { pinHash: hash, pinSalt: salt };
        return true;
      });

      if (!created) {
        res.status(409).json({
          error: 'PIN_ALREADY_CONFIGURED',
          message: 'PIN bersama sudah dikonfigurasi. Silakan masuk dengan PIN yang ada.',
        });
        return;
      }

      res.json({ valid: true, sessionToken: issueSessionToken() });
    })
  );

  // Verifikasi PIN Bersama
  app.post(
    '/api/auth/verify-pin',
    asyncHandler(async (req, res) => {
      const ip = req.ip || 'unknown';
      const lockMs = getPinLock(ip);
      if (lockMs > 0) {
        res.status(429).json({
          valid: false,
          message: `Terlalu banyak percobaan PIN salah. Coba lagi dalam ${Math.ceil(lockMs / 60000)} menit.`,
        });
        return;
      }

      const pin = String(req.body?.pin ?? '').trim();
      if (!pin) {
        res.status(400).json({ valid: false, message: 'PIN wajib diisi.' });
        return;
      }

      const envPin = (process.env.SHARED_PIN || '').trim();
      let ok: boolean;
      if (envPin) {
        ok = safeEqualStrings(pin, envPin);
      } else {
        const db = await readDatabase();
        if (!db.auth.pinHash || !db.auth.pinSalt) {
          res.status(400).json({
            valid: false,
            needsSetup: true,
            message: 'PIN bersama belum dibuat. Silakan buat PIN awal terlebih dahulu.',
          });
          return;
        }
        ok = verifyPinHash(pin, db.auth.pinHash, db.auth.pinSalt);
      }

      if (ok) {
        pinAttempts.delete(ip);
        res.json({ valid: true, sessionToken: issueSessionToken() });
      } else {
        registerPinFailure(ip);
        res.status(401).json({ valid: false, message: 'PIN salah. Silakan periksa kembali.' });
      }
    })
  );

  // Ambil daftar item & stok terkini
  app.get(
    '/api/stocks',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const db = await readDatabase();
      res.json({ items: db.items, today: todayBusinessDate() });
    })
  );

  // Tambah item baru
  app.post(
    '/api/items',
    requireAuth,
    asyncHandler(async (req, res) => {
      try {
        const input = validateItemBody(req.body);
        const newItem = await updateDatabase((db) => {
          if (db.items.some((i) => i.name.toLowerCase() === input.name.toLowerCase())) {
            throw new HttpError(409, { message: `Item "${input.name}" sudah ada di daftar.` });
          }
          const item: StockItem = {
            id: `item-${crypto.randomUUID()}`,
            ...input,
            stokAwal: 0,
            masuk: 0,
            keluar: 0,
            stokAkhir: 0,
            tanggal: todayBusinessDate(),
            updatedAt: new Date().toISOString(),
          };
          db.items.push(item);
          return item;
        });
        res.status(201).json({ success: true, item: newItem });
      } catch (err) {
        if (!sendHttpError(res, err)) throw err;
      }
    })
  );

  // Ubah item yang ada
  app.put(
    '/api/items/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      try {
        const id = String(req.params.id ?? '').trim();
        const input = validateItemBody(req.body);
        const updated = await updateDatabase((db) => {
          const idx = db.items.findIndex((i) => i.id === id);
          if (idx === -1) throw new HttpError(404, { message: 'Item tidak ditemukan.' });
          if (
            db.items.some(
              (i) => i.id !== id && i.name.toLowerCase() === input.name.toLowerCase()
            )
          ) {
            throw new HttpError(409, { message: `Item "${input.name}" sudah ada di daftar.` });
          }
          db.items[idx] = { ...db.items[idx], ...input, updatedAt: new Date().toISOString() };
          return db.items[idx];
        });
        res.json({ success: true, item: updated });
      } catch (err) {
        if (!sendHttpError(res, err)) throw err;
      }
    })
  );

  // Catat stok masuk / sisa malam
  app.post(
    '/api/transactions',
    requireAuth,
    asyncHandler(async (req, res) => {
      const itemId = String(req.body?.itemId ?? '').trim();
      const type = String(req.body?.type ?? '').trim() as TransactionType;
      const amount = parseNumber(req.body?.amount);
      const recorderName = String(req.body?.recorderName ?? '').trim();
      const outlet = String(req.body?.outlet ?? '').trim().slice(0, 60);
      const confirmAnomaly = req.body?.confirmAnomaly === true;

      if (!itemId) {
        res.status(400).json({ message: 'Item stok wajib dipilih.' });
        return;
      }
      if (type !== 'MASUK' && type !== 'SISA') {
        res.status(400).json({ message: 'Jenis pencatatan tidak valid.' });
        return;
      }
      if (amount === null || amount < 0 || (type === 'MASUK' && amount === 0)) {
        res.status(400).json({
          message:
            type === 'MASUK'
              ? 'Jumlah stok masuk harus berupa angka lebih besar dari 0.'
              : 'Jumlah sisa stok harus berupa angka dan tidak boleh negatif.',
        });
        return;
      }
      if (!recorderName || recorderName.length > 80) {
        res.status(400).json({ message: 'Nama pencatat wajib diisi (maks 80 karakter).' });
        return;
      }

      try {
        const result = await updateDatabase((db) => {
          const item = db.items.find((i) => i.id === itemId);
          if (!item) throw new HttpError(404, { message: 'Item stok tidak ditemukan.' });

          const now = new Date().toISOString();
          let anomaly = false;

          if (type === 'MASUK') {
            item.masuk = round3(item.masuk + amount);
            item.stokAkhir = Math.max(0, round3(item.stokAwal + item.masuk - item.keluar));
          } else {
            const available = round3(item.stokAwal + item.masuk);
            if (amount > available) {
              if (!confirmAnomaly) {
                throw new HttpError(409, {
                  message: 'Sisa stok lebih besar daripada stok awal + masuk.',
                  available,
                  inputSisa: amount,
                });
              }
              // Sisa fisik dikonfirmasi lebih besar: stok awal dikoreksi agar tabel tetap
              // seimbang (Awal + Masuk − Keluar = Akhir) dan stok keluar tidak minus.
              anomaly = true;
              item.stokAwal = round3(amount - item.masuk);
              item.keluar = 0;
            } else {
              item.keluar = round3(available - amount);
            }
            item.stokAkhir = amount;
          }

          item.updatedAt = now;

          const tx: StockTransaction = {
            id: `tx-${crypto.randomUUID()}`,
            itemId: item.id,
            itemName: item.name,
            unit: item.unit,
            type,
            amount,
            stokKeluarSetelah: item.keluar,
            stokAkhirSetelah: item.stokAkhir,
            recorderName,
            outlet: outlet || 'Umum',
            anomalyConfirmed: anomaly,
            createdAt: now,
          };
          db.transactions.unshift(tx);
          return { item: { ...item }, transaction: tx };
        });

        res.status(201).json({ success: true, ...result });
      } catch (err) {
        if (!sendHttpError(res, err)) throw err;
      }
    })
  );

  // Ambil riwayat transaksi
  app.get(
    '/api/transactions',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const db = await readDatabase();
      res.json({ transactions: db.transactions });
    })
  );

  // Reset data contoh awal (PIN bersama tetap dipertahankan)
  app.post(
    '/api/demo/reset',
    requireAuth,
    asyncHandler(async (_req, res) => {
      await updateDatabase((db) => {
        const seed = createServerSeed();
        db.items = seed.items;
        db.transactions = seed.transactions;
      });
      res.json({ success: true });
    })
  );

  // Rekomendasi belanja AI (memakai AI_SERVICE_URL jika ada, atau Gemini API di server).
  // Jika gagal → 502, Front-End otomatis menampilkan saran template (aturan DS) tanpa menghalangi pencatatan.
  app.post(
    '/api/recommendations',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const db = await readDatabase();
      const items = db.items;
      const recentTransactions = db.transactions.slice(0, 10);

      const externalAiUrl = (process.env.AI_SERVICE_URL || '').trim();
      try {
        if (externalAiUrl) {
          const extData = await callExternalAiService(externalAiUrl, items, recentTransactions);
          res.json(normalizeRecommendation(extData, 'ai-demo'));
          return;
        }
        res.json(await generateGeminiRecommendation(items, recentTransactions));
      } catch (err) {
        res.status(502).json({
          error: externalAiUrl ? 'EXTERNAL_AI_UNAVAILABLE' : 'AI_SERVICE_UNAVAILABLE',
          message: err instanceof Error ? err.message : 'Layanan AI tidak terjangkau.',
        });
      }
    })
  );

  // Endpoint API yang tidak dikenal → 404 JSON (bukan halaman HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Sabangdor Stok full-stack server running on http://0.0.0.0:${PORT} (${IS_PRODUCTION ? 'production' : 'development'}, database: ${USING_SUPABASE ? 'Supabase' : 'file JSON lokal'})`
    );
  });
}

void startServer().catch((err) => {
  console.error('Gagal menyalakan server:', err);
  process.exit(1);
});

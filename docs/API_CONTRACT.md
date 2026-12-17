# Kontrak API & Struktur GitHub Tim A26-CS282 (Dimsum Mentai Sabangdor)

Dokumen ini menjadi acuan tunggal (*Single Source of Truth*) agar tim **Front-End / Web** (Qanitah, Aurellia Inez, Cantika), **Data Science** (Naufal, Nabilla), dan **AI Engineer** (Teuku Zulfahri) yang berbeda kota dapat bekerja paralel tanpa konflik.

## 1. Pembagian Modul Web
- **Qanitah**: `PinGate.tsx`, `ItemManagerView.tsx`, `src/services/api.ts`, `server.ts`, Kontrak API
- **Aurellia Inez**: `StockRecordForm.tsx`, `AnomalyConfirmModal.tsx`, `src/utils/validators.ts`, `server/db.ts`
- **Cantika**: `StockSummary.tsx`, `AiRecommendationPanel.tsx`, `HistoryView.tsx`, `GuideAndTeamView.tsx`

## 2. Daftar Endpoint API (JSON)

Base URL: `VITE_API_BASE_URL` (default `/api`).
Semua endpoint setelah autentikasi wajib menyertakan header: `Authorization: Bearer <sessionToken>`.

### A. Status & Setup PIN Bersama
- `GET /api/auth/status` -> `{ "pinConfigured": true | false, "envControlled": true | false }`
- `POST /api/auth/setup-pin` (hanya saat belum ada PIN) -> `{ "pin": "1234" }` -> `{ "valid": true, "sessionToken": "..." }`
- `POST /api/auth/verify-pin` -> `{ "pin": "1234" }` -> `{ "valid": true, "sessionToken": "..." }` (atau `401` jika salah, `429` jika 5x salah berturut-turut → terkunci 5 menit)

### B. Ambil Ringkasan Stok (17+ Item, 3 Kategori)
`GET /api/stocks`
- Response 200: `{ "items": [StockItem], "today": "2026-12-17" }`
- `StockItem.tanggal` (YYYY-MM-DD, WIB) = tanggal buku stok harian. Saat hari berganti, server otomatis melakukan tutup buku: `stokAwal = stokAkhir kemarin`, `masuk = 0`, `keluar = 0`.

### C. Tambah / Ubah Master Item
`POST /api/items` | `PUT /api/items/:id`
- Request: `{ "name": "Saus Mentai", "category": "Bahan Baku", "unit": "gram", "minStock": 1000 }`

### D. Catat Stok Masuk / Sisa Malam
`POST /api/transactions`
- Request: `{ "itemId": "bb-1", "type": "MASUK" | "SISA", "amount": 10.5, "recorderName": "Rina", "outlet": "Outlet Sukodono", "confirmAnomaly": false }`
- Response 409 jika `type === "SISA"` dan `amount > (stokAwal + masuk)` saat `confirmAnomaly === false`.
- Rumus Server: `keluar = max(0, (stokAwal + masuk) - sisa)`, `stokAkhir = sisa`.
- `MASUK`: `masuk += amount`, `stokAkhir = stokAwal + masuk - keluar`.
- Jika sisa > stok tersedia dan dikonfirmasi (`confirmAnomaly: true`): `keluar = 0`, `stokAkhir = sisa`, dan `stokAwal` dikoreksi menjadi `sisa - masuk` agar tabel tetap seimbang.
- Semua proses baca-ubah-simpan database berjalan bergiliran (antrean), sehingga pencatatan bersamaan dari beberapa outlet tidak saling menimpa.

### E. Riwayat Transaksi
`GET /api/transactions`
- Response 200: `{ "transactions": [StockTransaction] }`

### F. Rekomendasi Belanja (FastAPI/Flask atau Gemini API Server)
`POST /api/recommendations`
- Response 200: `{ "source": "ai-gemini", "isDemoData": true, "generatedAt": "...", "summary": "...", "highlights": [...] }`
- Jika `AI_SERVICE_URL` diatur di `.env`, Back-End meneruskan request `POST { items, transactions }` ke service FastAPI/Flask tersebut. Respons wajib memuat minimal `summary` (string) dan `highlights` (array `{ id, name, currentStock, minStock, unit, suggestion }`); field lain dirapikan otomatis oleh server.
- Jika layanan AI mati, kembalikan HTTP 502/503 agar Front-End beralih ke saran template lokal tanpa menghalangi pencatatan.

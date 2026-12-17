# Sabangdor Stok — Sistem Pencatatan & Pemantauan Stok (Tim A26-CS282)

Aplikasi web **Mobile-First Full-Stack** untuk pencatatan dan pemantauan stok operasional **3 outlet terpusat UMKM Dimsum Mentai Sabangdor** (17 item awal dalam 3 kategori: Bahan Baku, Packaging, dan Operasional).

---

## 1. Pembagian Modul Tim (A26-CS282)

| Anggota | Fokus & Tanggung Jawab | File Utama |
| :--- | :--- | :--- |
| **Qanitah** | Gerbang PIN, Kelola Item, Kontrak & Integrasi API | `src/components/PinGate.tsx`, `src/components/ItemManagerView.tsx`, `src/services/api.ts`, `server.ts` |
| **Aurellia Inez** | Form Pencatatan, Validasi, Rumus Stok, Persistensi & Deploy | `src/components/StockRecordForm.tsx`, `src/components/AnomalyConfirmModal.tsx`, `src/utils/validators.ts`, `server/db.ts` |
| **Cantika** | Dashboard Mobile, Penanda Belanja, Riwayat, Feedback & Panduan | `src/components/StockSummary.tsx`, `src/components/AiRecommendationPanel.tsx`, `src/components/HistoryView.tsx`, `src/components/GuideAndTeamView.tsx` |
| **Naufal & Nabilla (DS)** | Analisis data, pembersihan, dataset contoh & threshold | Output terhubung via layanan AI |
| **Teuku Zulfahri (AE)** | Model prediksi & GenAI (FastAPI/Flask) | Terhubung via `AI_SERVICE_URL` di `server.ts` |

---

## 2. Cara Menjalankan Proyek di Lokal (Laptop / VS Code)

### Prasyarat
- **Node.js v20+** (disarankan Node.js v22 LTS)
- **npm**

### Langkah-langkah:
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Buat file `.env` dari `.env.example`:**
   ```bash
   cp .env.example .env
   ```
   Isi variabel berikut sesuai kebutuhan:
   - `GEMINI_API_KEY` *(opsional jika memakai layanan AI eksternal)*: API key Gemini di server.
   - `SHARED_PIN` *(opsional)*: PIN bersama 4–8 digit (misal `2468`). Jika dikosongkan, aplikasi akan meminta Anda membuat PIN bersama saat pertama kali dibuka.
   - `AI_SERVICE_URL` *(opsional)*: URL endpoint FastAPI/Flask milik AI Engineer (jika dikosongkan, server otomatis menggunakan Gemini API).
   - `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` *(disarankan saat deploy)*: database online Supabase, lihat bagian 2a.
   - `DATA_DIR` *(opsional, hanya jika tidak memakai Supabase)*: folder database JSON (default `./data`).
   - `SESSION_SECRET` *(opsional)*: jika kosong, dibuat otomatis sekali dan disimpan di database.
3. **Jalankan mode pengembangan (Front-End + Back-End bersamaan di port 3000):**
   ```bash
   npm run dev
   ```
   Buka browser dan akses **`http://localhost:3000`**.
4. **Build & Jalankan Mode Produksi:**
   ```bash
   npm run build
   npm start
   ```
   `npm start` menjalankan server dengan flag `--prod` sehingga file hasil build (`dist/`) yang disajikan, bukan mode pengembangan.

---

## 2a. Database Online dengan Supabase (untuk deploy)

Aplikasi otomatis memakai **Supabase (PostgreSQL)** jika `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` diisi. Jika kosong, aplikasi memakai file JSON lokal (cocok untuk coba di laptop).

1. Buat project baru di [supabase.com](https://supabase.com) (gratis). Pilih region **Southeast Asia (Singapore)** agar cepat dari Indonesia.
2. Buka **SQL Editor → New query**, tempel seluruh isi file **`supabase/schema.sql`**, lalu klik **Run**. Ini membuat tabel `items`, `transactions`, dan `app_settings`.
3. Buka **Project Settings → API** (atau **API Keys**), salin:
   - **Project URL** → isi ke `SUPABASE_URL`
   - key **service_role** (atau **secret**) → isi ke `SUPABASE_SERVICE_ROLE_KEY`
4. Isi kedua variabel itu di `.env` (lokal) atau di **Environment Variables** hosting back-end, lalu jalankan/deploy ulang.
5. Saat pertama kali terhubung, server otomatis mengisi 17 item data contoh. Buka website dan buat PIN bersama.
6. Cek koneksi: buka `/api/health`. Jika berisi `"database":"supabase"`, berarti sudah tersambung.

Catatan keamanan & pemakaian:
- Key **service_role** itu RAHASIA: hanya untuk server, jangan diberi awalan `VITE_`, dan jangan di-commit ke GitHub.
- Semua tabel memakai Row Level Security tanpa policy, jadi tidak bisa dibaca dari browser memakai anon key. Hanya back-end yang bisa mengakses.
- Data bisa dilihat/diedit langsung di **Table Editor** Supabase.
- Project Supabase gratis akan di-*pause* jika tidak dipakai sekitar 1 minggu. Jika di-pause, buka dashboard Supabase lalu klik **Restore project** (data tetap aman).
- Jalankan back-end sebagai **satu instance** saja (default di Render/Railway), karena antrean simpan berada di dalam server.

## 2b. Cara Kerja Database (`server/db.ts`)

- Penyimpanan: Supabase (lihat 2a) atau file `data/sabangdor-db.json` (atau `DATA_DIR`) jika Supabase tidak diisi. Penulisan file bersifat atomik (tulis ke file sementara lalu rename). Pada Supabase, hanya baris yang berubah yang disimpan.
- **Tutup buku harian otomatis (WIB):** setiap item punya kolom `tanggal`. Saat hari berganti, `stokAwal` = stok akhir kemarin, sedangkan `masuk` dan `keluar` kembali 0. Rumus: `Keluar = Awal + Masuk − Sisa`, `Akhir = Sisa`.
- **Antrean baca–ubah–simpan:** pencatatan yang masuk bersamaan dari beberapa outlet diproses bergiliran sehingga tidak ada data yang tertimpa.
- **File rusak tidak ditimpa diam-diam (mode JSON):** jika file database tidak bisa dibaca, salinannya disimpan sebagai `sabangdor-db.json.rusak-<waktu>.json` sebelum database dibuat ulang.
- Database lama (tanpa kolom `tanggal`) otomatis dimigrasi saat pertama dibaca.

---

## 2c. Menyambungkan Layanan AI (AE) di Render

1. Setelah AE mengirim URL layanannya (bentuknya `https://<nama-service>.onrender.com/recommendations`), buka pengaturan **Environment Variables** di hosting back-end.
2. Tambahkan `AI_SERVICE_URL` = URL lengkap tersebut (termasuk `/recommendations`), lalu restart/redeploy back-end.
3. Cek di Dashboard: klik **Muat Ulang** di kotak Rekomendasi. Jika muncul kalimat rekomendasi dari AI, berarti sudah tersambung. Jika muncul "Saran Template Otomatis", layanan AI belum terjangkau.
4. Back-end menunggu jawaban layanan AI paling lama **15 detik**.

> **Penting sebelum demo:** Render versi gratis akan "tidur" setelah 15 menit tidak dipakai dan butuh sekitar 1 menit untuk bangun. Buka URL layanan AI di browser dulu (tunggu sampai merespons) beberapa menit sebelum demo, baru buka website. Kalau tidak, permintaan pertama akan melewati batas waktu dan website menampilkan saran template.

---

## 3. Cara Mengganti Data Contoh dengan Data Asli Owner

Karena data awal berisi **17 item contoh**, saat daftar final dari owner (Michelle) sudah siap:
1. **Langsung dari Aplikasi (Tanpa Edit Kode):**
   - Masuk ke tab **Kelola Item** → klik **Ubah** pada item yang ingin disesuaikan (nama, kategori, satuan, batas minimum) atau tambah item baru.
2. **Mengganti Data Bawaan di Kode (`server/seed.ts`):**
   - Buka file **`server/seed.ts`**, lalu sesuaikan daftar 17 item di `createServerSeed()`.
   - Buka tab **Cara Memakai** → klik **Reset Data Contoh Awal** (atau hapus `data/sabangdor-db.json` lalu restart server).

---

## 4. Alur Kerja GitHub Tim Lintas Kota

- Jangan push langsung ke branch `main`. Selalu buat branch per fitur (`feat/fe-pin-items`, `feat/fe-form-validation`, `feat/fe-dashboard`).
- Jangan pernah commit file `.env` atau folder `data/` (keduanya sudah dikecualikan di `.gitignore`).
- Acuan format JSON antar tim tercantum di **`docs/API_CONTRACT.md`**.

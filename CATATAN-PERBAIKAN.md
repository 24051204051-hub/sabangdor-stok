# Catatan Perbaikan (17 Des 2026)

## Database & Back-End (`server/db.ts`, `server.ts`)
1. **Tutup buku harian otomatis (WIB).** Sebelumnya Stok Awal tidak pernah berganti dan Masuk/Keluar menumpuk sejak hari pertama, jadi rumus `Keluar = Awal + Masuk − Sisa` salah mulai hari kedua. Sekarang tiap item punya kolom `tanggal`; saat hari berganti, stok akhir kemarin jadi stok awal hari ini dan Masuk/Keluar kembali 0. Kolom "Tanggal" di tabel memakai tanggal ini.
2. **Data tidak lagi saling menimpa.** Dulu hanya proses tulis yang diantrekan; dua pencatatan bersamaan (mis. dua outlet) bisa membaca data yang sama lalu saling menimpa. Sekarang baca–ubah–simpan berjalan bergiliran (diuji: 20 pencatatan serentak tercatat semua).
3. **File database rusak tidak ditimpa diam-diam.** Dulu jika JSON gagal dibaca, seluruh data langsung diganti data contoh. Sekarang salinan file rusak disimpan dulu (`*.rusak-<waktu>.json`).
4. **Sisa > stok (anomali) yang dikonfirmasi** kini mengoreksi stok awal supaya tabel tetap seimbang, sehingga pencatatan Stok Masuk berikutnya tidak "menghapus" sisa yang sudah dikonfirmasi.
5. **ID unik** memakai `crypto.randomUUID()` (sebelumnya `Date.now()` bisa bentrok).
6. **Server tidak crash saat error** (handler async dibungkus) dan endpoint `/api/...` yang salah membalas 404 JSON.
7. **Sesi tidak hilang setiap server restart** (rahasia sesi disimpan di database / `SESSION_SECRET`).
8. **Batas tebak PIN:** 5x salah → dikunci 5 menit.
9. **Nama item ganda ditolak** saat tambah/ubah item.
10. **Respons layanan AI dirapikan** sebelum dikirim ke Front-End agar format selalu sesuai kontrak.
11. **Batas waktu panggilan layanan AI eksternal (`AI_SERVICE_URL`) dinaikkan dari 4,5 detik ke 15 detik** (permintaan AE: panggilan Gemini butuh ~5,7 detik, Google mewajibkan minimal 10 detik). Batas di Front-End tetap 20 detik, jadi masih cukup.
12. `DATA_DIR` bisa diarahkan ke disk permanen saat deploy.

## Database Online: Supabase (tambahan, 17 Des siang)
- Penyimpanan sekarang bisa memakai **Supabase (PostgreSQL)** agar data permanen saat deploy (syarat wajib di project plan). Aktif otomatis jika `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` diisi; jika kosong tetap memakai file JSON lokal.
- File baru: `supabase/schema.sql` (tabel `items`, `transactions`, `app_settings`, cek angka tidak minus, nama item unik, RLS aktif) dan `server/supabaseStore.ts`.
- Tampilan, API, dan rumus stok tidak berubah. Semua perbaikan sebelumnya (tutup buku harian, antrean simpan, dll.) tetap berlaku.
- Diuji dengan PostgreSQL 16 lokal: data contoh terisi otomatis, 10 pencatatan serentak tercatat semua, tutup buku harian, restart server (sesi tetap), tambah item & tolak nama ganda, reset data, dan alur di browser.
- Panduan setup ada di README bagian 2a.

## Konfigurasi
- `npm install` sebelumnya **gagal** (bentrok versi `esbuild` dengan Vite 8) → diperbaiki.
- `npm start` sebelumnya tetap menjalankan mode pengembangan → sekarang benar-benar mode produksi (`tsx server.ts --prod`).

## Front-End
- Simpan pencatatan tidak lagi menunggu AI selesai (dulu tombol bisa tertahan hingga 20 detik).
- Jam riwayat ditampilkan dalam WIB.
- Reset Data Contoh perlu klik 2x (konfirmasi) karena menghapus semua pencatatan.
- Pesan jelas saat server tidak terjangkau / terlalu lama.
- Saran cadangan (saat AI mati) memakai aturan DS: tampil jumlah minimal yang perlu dibeli per item.
- Tampilan & animasi: kartu ringkasan dengan angka berjalan, indikator tab/filter yang bergeser halus, daftar muncul bertahap, toast dengan ikon & progress, tombol simpan dengan status "Tersimpan!", layar PIN dengan logo melayang & getar saat PIN salah, skeleton shimmer. Menghormati setelan "kurangi gerakan" di HP.
- Modal konfirmasi anomali dipindah ke portal (sebelumnya bisa muncul di luar layar).

## Data Science (`DS output/`)
- Tambah `requirements.txt`: model `.pkl` hanya bisa dibuka dengan **scikit-learn 1.6.1** (versi lain gagal load).
- README_ML: jumlah kolom dibetulkan (16), aturan label, pembagian data, tabel perbandingan model + alasan pemilihan, pemetaan kolom aplikasi → fitur model, catatan pemeriksaan.
- Metrik dicek ulang dengan memuat model & dataset: Accuracy 91,67%, F1 macro 92,00% (sesuai).
- `stokAkhir_Hitung` di dataset dibulatkan 2 desimal.
- `dokumentasi_model_sabangdor.json` ditambah versi library, aturan label, dan metrik.

## Belum dikerjakan (di luar bagian FS/DS)
- Layanan AI milik AE akan di-deploy terpisah ke Render. Setelah URL-nya dikirim, pasang di `AI_SERVICE_URL` pada hosting back-end (lihat README bagian 2c).

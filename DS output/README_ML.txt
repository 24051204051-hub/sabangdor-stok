# DATA SCIENCE OUTPUT — PROYEK SABANGDOR

## 1. Deskripsi
Folder ini berisi hasil pekerjaan tim Data Science untuk proyek Sabangdor, yaitu analisis persediaan stok, pembuatan dataset sintetis, dan model klasifikasi risiko stok.

## 2. Daftar File

1. output_rekomendasi_ds.csv
   - Hasil rekomendasi restock dari proses analisis DS.

2. dataset_sintetis_sabangdor.csv
   - Dataset sintetis sebanyak 1.020 baris (17 item x 60 hari, 1 Jan - 1 Mar 2026).
   - Memiliki 16 kolom: 14 kolom data + 2 kolom validasi (stokAkhir_Hitung, cek_stok).
   - Semua baris berlabel jenisData = "SINTETIS" (data contoh, bukan data asli UMKM).
   - Digunakan untuk training dan pengujian model ML.

3. model_random_forest_sabangdor.pkl
   - Model klasifikasi risiko stok hasil training Random Forest.

4. dokumentasi_model_sabangdor.json
   - Berisi informasi model, target, kelas prediksi, dan urutan fitur input.

5. hasil_pengujian_model_sabangdor.csv
   - Contoh hasil pengujian prediksi model.

## 3. Informasi Model

Nama model: Random Forest Classifier

Target prediksi: labelRisiko

Kategori risiko:
- RENDAH
- SEDANG
- TINGGI

Fitur input:
1. stokAwal
2. stokMasuk
3. pemakaian
4. stokAkhir
5. minStock
6. rataPemakaian

Konfigurasi:
- n_estimators: 100
- random_state: 42
- class_weight: balanced

Aturan label (dihitung dari data, lalu dipelajari model):
- estimasiHariHabis = stokAkhir / rataPemakaian (rata-rata pemakaian 7 hari terakhir)
- TINGGI : estimasiHariHabis <= 3 hari
- SEDANG : 3 < estimasiHariHabis <= 7 hari
- RENDAH : estimasiHariHabis > 7 hari

Pembagian data: berdasarkan urutan tanggal (bukan acak) agar tidak bocor ke masa depan.
- Training: 816 baris (1 Jan - 17 Feb 2026)
- Testing : 204 baris (18 Feb - 1 Mar 2026)

Versi library: lihat requirements.txt (model WAJIB dibuka dengan scikit-learn 1.6.1).

## 4. Hasil Evaluasi

Dataset testing: 204 data

Accuracy: 91,67%
Precision Macro: 92,79%
Recall Macro: 91,30%
F1-Score Macro: 92,00%

Tabel perbandingan model (data testing, rata-rata macro):

| Model               | Accuracy | Precision | Recall | F1-Score |
|---------------------|----------|-----------|--------|----------|
| Logistic Regression | 70,10%   | 84,81%    | 55,40% | 52,71%   |
| Random Forest       | 91,67%   | 92,79%    | 91,30% | 92,00%   |

Alasan memilih Random Forest: skor F1 jauh lebih tinggi dan mampu mengenali kelas
TINGGI (Logistic Regression hampir tidak pernah menebak TINGGI, recall 3%).
Angka di atas sudah dicek ulang dengan memuat file .pkl dan dataset CSV (hasil sama).

## 5. Catatan

Dataset yang digunakan merupakan data sintetis, bukan keseluruhan data operasional asli UMKM.

Hasil evaluasi menunjukkan kemampuan model mempelajari pola label risiko pada dataset sintetis. Performa pada data operasional perlu diuji lebih lanjut.

Catatan pemeriksaan:
- Contoh uji di hasil_pengujian_model_sabangdor.csv (stokAkhir 40, rataPemakaian 10 -> estimasi 4 hari)
  menurut aturan label seharusnya SEDANG, tetapi model memprediksi RENDAH (61%). Ini karena angka
  contoh berada di luar rentang data latih (pemakaian 80 per hari jauh di atas data sintetis).
  Saat dipakai di aplikasi, sebaiknya tampilkan juga estimasi hari habis hasil rumus sebagai pembanding.
- Notebook masih memakai path Google Colab (/content/...) dan perintah google.colab.files.download.
  Jika dijalankan di laptop, ganti path ke lokasi file dan hapus sel download.
- Pada notebook EDA, sheet "10_Riwayat_Stok_Harian" masih kosong (0 baris), sehingga dataset dibuat
  dengan simulasi (sel pembuatan dataset sintetis).
- Kolom stokAkhir_Hitung di CSV sudah dibulatkan 2 desimal (sebelumnya ada angka seperti 7.610000000000001).

## 6. Integrasi

File model dan dokumentasi fitur disediakan untuk membantu tim AI Engineer dalam mengintegrasikan model ke layanan backend/API.

Pemetaan kolom aplikasi -> fitur model:
- stokAwal  <- item.stokAwal
- stokMasuk <- item.masuk
- pemakaian <- item.keluar
- stokAkhir <- item.stokAkhir
- minStock  <- item.minStock
- rataPemakaian <- rata-rata item.keluar 7 hari terakhir (dari riwayat)

Layanan model (FastAPI/Flask) cukup dipasang di AI_SERVICE_URL. Back-end mengirim
POST { items, transactions } dan menunggu balasan { summary, highlights[] }
(format lengkap di docs/API_CONTRACT.md bagian F).
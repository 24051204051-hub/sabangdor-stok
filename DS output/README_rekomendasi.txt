DOKUMENTASI OUTPUT DATA SCIENCE SABANGDOR

1. Nama File
output_rekomendasi_ds.csv

2. Tujuan
Menyediakan hasil analisis rekomendasi restock barang berdasarkan perbandingan stok akhir dengan stok minimum.

3. Struktur Data
- itemId: ID barang
- itemName: Nama barang
- unit: Satuan barang
- stokAkhir: Jumlah stok saat ini
- minStock: Batas minimum stok
- kebutuhanRestock: Jumlah kekurangan stok
- statusStock: Status persediaan
- rekomendasi: Saran tindakan

4. Metode
Rekomendasi menggunakan aturan:
Jika stokAkhir lebih kecil dari minStock, barang masuk daftar rekomendasi restock.

5. Catatan
Output ini merupakan rekomendasi berbasis aturan (rule-based), bukan prediksi Machine Learning.

6. Penggunaan
File disiapkan sebagai bahan integrasi dengan aplikasi Sabangdor oleh tim Full Stack.

7. Pemakaian di aplikasi
Aturan ini sudah dipakai di kotak "Rekomendasi Prioritas Restok" sebagai saran cadangan
ketika layanan AI tidak terjangkau: item dengan stokAkhir < minStock ditampilkan beserta
kebutuhanRestock = minStock - stokAkhir, diurutkan dari persentase stok terendah.

-- =====================================================================
-- Skema database Sabangdor Stok untuk Supabase (PostgreSQL)
-- Cara pakai: Supabase Dashboard → SQL Editor → New query → tempel seluruh
-- isi file ini → Run. Cukup dijalankan SEKALI. Aman dijalankan ulang.
-- =====================================================================

-- Master item + posisi stok harian
create table if not exists public.items (
  id            text primary key,
  name          text not null,
  category      text not null check (category in ('Bahan Baku', 'Packaging', 'Operasional')),
  unit          text not null,
  min_stock     double precision not null default 0 check (min_stock >= 0),
  stok_awal     double precision not null default 0 check (stok_awal >= 0),
  masuk         double precision not null default 0 check (masuk >= 0),
  keluar        double precision not null default 0 check (keluar >= 0),
  stok_akhir    double precision not null default 0 check (stok_akhir >= 0),
  tanggal       date not null default ((now() at time zone 'Asia/Jakarta')::date),
  sort_order    integer not null default 0,
  updated_at    timestamptz not null default now()
);

-- Nama item tidak boleh ganda (tanpa membedakan huruf besar/kecil)
create unique index if not exists items_name_unique on public.items (lower(name));

-- Riwayat pencatatan stok masuk / sisa malam
create table if not exists public.transactions (
  id                   text primary key,
  item_id              text not null references public.items (id) on delete cascade,
  item_name            text not null,
  unit                 text not null,
  type                 text not null check (type in ('MASUK', 'SISA')),
  amount               double precision not null check (amount >= 0),
  stok_keluar_setelah  double precision not null default 0,
  stok_akhir_setelah   double precision not null default 0,
  recorder_name        text not null,
  outlet               text not null default 'Umum',
  anomaly_confirmed    boolean not null default false,
  created_at           timestamptz not null default now()
);

create index if not exists transactions_created_at_idx on public.transactions (created_at desc);
create index if not exists transactions_item_id_idx on public.transactions (item_id);

-- Pengaturan aplikasi (hash PIN bersama, rahasia sesi, penanda data awal)
create table if not exists public.app_settings (
  key    text primary key,
  value  text
);

-- Keamanan: aktifkan Row Level Security TANPA policy.
-- Artinya tabel TIDAK bisa diakses dengan anon key dari browser.
-- Hanya back-end (memakai service_role key) yang boleh membaca/menulis.
alter table public.items enable row level security;
alter table public.transactions enable row level security;
alter table public.app_settings enable row level security;

-- Izin akses untuk back-end (service_role). Diperlukan jika saat membuat project
-- opsi "Berikan akses API ke tabel baru secara otomatis" TIDAK dicentang.
-- anon & authenticated sengaja tidak diberi akses.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.items, public.transactions, public.app_settings to service_role;

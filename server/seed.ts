import type { StockItem, StockTransaction } from '../src/types/stock';

function todayWib(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * DATA AWAL 17 ITEM OPERASIONAL DIMSUM MENTAI SABANGDOR
 * ---------------------------------------------------------
 * Catatan untuk Qanitah & Tim:
 * Saat data asli dari Owner (Michelle) sudah siap, cukup ubah
 * nama, kategori ('Bahan Baku' | 'Packaging' | 'Operasional'),
 * satuan, batas minimum (minStock), dan stok awal di file ini,
 * lalu klik "Reset Data Contoh Awal" di tab Cara Memakai.
 */
export function createServerSeed(): {
  items: StockItem[];
  transactions: StockTransaction[];
} {
  const now = new Date().toISOString();
  const earlierToday = new Date(Date.now() - 1000 * 60 * 95).toISOString();

  const tanggal = todayWib();

  const rawItems: Omit<StockItem, 'tanggal'>[] = [
    // 10 Bahan Baku / Setengah Jadi
    {
      id: 'bb-1',
      name: 'Adonan Dimsum Ayam',
      category: 'Bahan Baku',
      unit: 'kg',
      minStock: 5,
      stokAwal: 12,
      masuk: 4,
      keluar: 6.5,
      stokAkhir: 9.5,
      updatedAt: now,
    },
    {
      id: 'bb-2',
      name: 'Kulit Dimsum',
      category: 'Bahan Baku',
      unit: 'pack',
      minStock: 6,
      stokAwal: 10,
      masuk: 0,
      keluar: 2,
      stokAkhir: 8,
      updatedAt: now,
    },
    {
      id: 'bb-3',
      name: 'Saus Mentai',
      category: 'Bahan Baku',
      unit: 'gram',
      minStock: 1000,
      stokAwal: 2500,
      masuk: 0,
      keluar: 600,
      stokAkhir: 1900,
      updatedAt: now,
    },
    {
      id: 'bb-4',
      name: 'Bakpao Mentah',
      category: 'Bahan Baku',
      unit: 'pcs',
      minStock: 20,
      stokAwal: 28,
      masuk: 0,
      keluar: 14,
      stokAkhir: 14,
      updatedAt: now,
    },
    {
      id: 'bb-5',
      name: 'Saus Bolognese',
      category: 'Bahan Baku',
      unit: 'gram',
      minStock: 500,
      stokAwal: 900,
      masuk: 0,
      keluar: 150,
      stokAkhir: 750,
      updatedAt: now,
    },
    {
      id: 'bb-6',
      name: 'Nori / Rumput Laut',
      category: 'Bahan Baku',
      unit: 'lembar',
      minStock: 20,
      stokAwal: 35,
      masuk: 0,
      keluar: 0,
      stokAkhir: 35,
      updatedAt: earlierToday,
    },
    {
      id: 'bb-7',
      name: 'Keju Topping',
      category: 'Bahan Baku',
      unit: 'pack',
      minStock: 4,
      stokAwal: 5,
      masuk: 0,
      keluar: 2,
      stokAkhir: 3,
      updatedAt: now,
    },
    {
      id: 'bb-8',
      name: 'Chili Oil',
      category: 'Bahan Baku',
      unit: 'gram',
      minStock: 400,
      stokAwal: 800,
      masuk: 0,
      keluar: 0,
      stokAkhir: 800,
      updatedAt: earlierToday,
    },
    {
      id: 'bb-9',
      name: 'Minyak Goreng',
      category: 'Bahan Baku',
      unit: 'liter',
      minStock: 3,
      stokAwal: 5,
      masuk: 0,
      keluar: 0.5,
      stokAkhir: 4.5,
      updatedAt: earlierToday,
    },
    {
      id: 'bb-10',
      name: 'Bumbu Pelengkap',
      category: 'Bahan Baku',
      unit: 'pack',
      minStock: 4,
      stokAwal: 6,
      masuk: 0,
      keluar: 0,
      stokAkhir: 6,
      updatedAt: earlierToday,
    },

    // 6 Packaging
    {
      id: 'pk-1',
      name: 'Paper Box / Mika Dimsum',
      category: 'Packaging',
      unit: 'pcs',
      minStock: 50,
      stokAwal: 120,
      masuk: 0,
      keluar: 25,
      stokAkhir: 95,
      updatedAt: now,
    },
    {
      id: 'pk-2',
      name: 'Cup Saus',
      category: 'Packaging',
      unit: 'pcs',
      minStock: 50,
      stokAwal: 70,
      masuk: 0,
      keluar: 30,
      stokAkhir: 40,
      updatedAt: now,
    },
    {
      id: 'pk-3',
      name: 'Sumpit',
      category: 'Packaging',
      unit: 'pasang',
      minStock: 40,
      stokAwal: 90,
      masuk: 0,
      keluar: 15,
      stokAkhir: 75,
      updatedAt: earlierToday,
    },
    {
      id: 'pk-4',
      name: 'Kantong Kresek',
      category: 'Packaging',
      unit: 'pack',
      minStock: 5,
      stokAwal: 8,
      masuk: 0,
      keluar: 0,
      stokAkhir: 8,
      updatedAt: earlierToday,
    },
    {
      id: 'pk-5',
      name: 'Stiker Sabangdor',
      category: 'Packaging',
      unit: 'pcs',
      minStock: 50,
      stokAwal: 110,
      masuk: 0,
      keluar: 20,
      stokAkhir: 90,
      updatedAt: earlierToday,
    },
    {
      id: 'pk-6',
      name: 'Tisu / Garpu Mini',
      category: 'Packaging',
      unit: 'pack',
      minStock: 4,
      stokAwal: 7,
      masuk: 0,
      keluar: 0,
      stokAkhir: 7,
      updatedAt: earlierToday,
    },

    // 1 Operasional
    {
      id: 'op-1',
      name: 'Gas LPG 3kg',
      category: 'Operasional',
      unit: 'tabung',
      minStock: 2,
      stokAwal: 3,
      masuk: 0,
      keluar: 0,
      stokAkhir: 3,
      updatedAt: earlierToday,
    },
  ];

  const items: StockItem[] = rawItems.map((item) => ({ ...item, tanggal }));

  const transactions: StockTransaction[] = [
    {
      id: 'tx-seed-2',
      itemId: 'pk-2',
      itemName: 'Cup Saus',
      unit: 'pcs',
      type: 'SISA',
      amount: 40,
      stokKeluarSetelah: 30,
      stokAkhirSetelah: 40,
      recorderName: 'Rina',
      outlet: 'Outlet Sukodono',
      anomalyConfirmed: false,
      createdAt: now,
    },
    {
      id: 'tx-seed-1',
      itemId: 'bb-1',
      itemName: 'Adonan Dimsum Ayam',
      unit: 'kg',
      type: 'MASUK',
      amount: 4,
      stokKeluarSetelah: 6.5,
      stokAkhirSetelah: 9.5,
      recorderName: 'Michelle',
      outlet: 'Outlet Utama',
      anomalyConfirmed: false,
      createdAt: earlierToday,
    },
  ];

  return { items, transactions };
}

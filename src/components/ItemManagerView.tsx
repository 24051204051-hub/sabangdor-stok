import { useState, type FormEvent } from 'react';
import { Pencil } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { stockApi } from '../services/api';
import type { ItemCategory, StockItem, ToastMessage } from '../types/stock';
import { validatePositiveNumber, validateRequiredText } from '../utils/validators';

interface ItemManagerViewProps {
  items: StockItem[];
  onChanged: () => Promise<void>;
  onToast: (message: string, type: ToastMessage['type']) => void;
}

export function ItemManagerView({ items, onChanged, onToast }: ItemManagerViewProps) {
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Bahan Baku');
  const [unit, setUnit] = useState('');
  const [minStock, setMinStock] = useState('');

  const [errName, setErrName] = useState('');
  const [errUnit, setErrUnit] = useState('');
  const [errMin, setErrMin] = useState('');
  const [saving, setSaving] = useState(false);

  function resetForm() {
    setEditId(null);
    setName('');
    setCategory('Bahan Baku');
    setUnit('');
    setMinStock('');
    setErrName('');
    setErrUnit('');
    setErrMin('');
  }

  function startEdit(item: StockItem) {
    setEditId(item.id);
    setName(item.name);
    setCategory(item.category);
    setUnit(item.unit);
    setMinStock(String(item.minStock));
    setErrName('');
    setErrUnit('');
    setErrMin('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrName('');
    setErrUnit('');
    setErrMin('');

    const nameCheck = validateRequiredText(name, 'Nama item');
    const unitCheck = validateRequiredText(unit, 'Satuan');
    const minCheck = validatePositiveNumber(minStock, {
      allowZero: true,
      label: 'Batas minimum',
    });

    if (!nameCheck.valid) setErrName(nameCheck.message || '');
    if (!unitCheck.valid) setErrUnit(unitCheck.message || '');
    if (!minCheck.valid) setErrMin(minCheck.message || '');

    if (
      !nameCheck.valid ||
      !unitCheck.valid ||
      !minCheck.valid ||
      !nameCheck.value ||
      !unitCheck.value ||
      minCheck.value === undefined
    ) {
      return;
    }

    setSaving(true);
    try {
      await stockApi.saveItem(
        {
          name: nameCheck.value,
          category,
          unit: unitCheck.value,
          minStock: minCheck.value,
        },
        editId
      );
      onToast(
        editId ? 'Item berhasil diperbarui.' : 'Item baru berhasil ditambahkan.',
        'success'
      );
      resetForm();
      await onChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan item.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="manage-item-title" className="card p-4 sm:p-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.h1
            key={editId ? 'edit' : 'add'}
            id="manage-item-title"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
            transition={{ duration: 0.18 }}
            className="text-lg font-bold text-slate-900"
          >
            {editId ? 'Ubah Data Item Stok' : 'Tambah Item Stok Baru'}
          </motion.h1>
        </AnimatePresence>
        <p className="mt-0.5 text-sm text-slate-500">
          Daftar awal berisi 17 item dalam 3 kategori. Anda dapat menambah atau menyesuaikan satuan dan batas minimum.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="manage-name" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Nama Item <span className="text-[#DE3522]">*</span>
              </label>
              <input
                id="manage-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errName) setErrName('');
                }}
                placeholder="Contoh: Saus Mentai"
                className="field w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/20 focus:border-[#DE3522]"
              />
              {errName && <p className="mt-1.5 text-xs font-semibold text-red-700">{errName}</p>}
            </div>

            <div>
              <label htmlFor="manage-cat" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Kategori <span className="text-[#DE3522]">*</span>
              </label>
              <select
                id="manage-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="field w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/20 focus:border-[#DE3522]"
              >
                <option value="Bahan Baku">Bahan Baku</option>
                <option value="Packaging">Packaging</option>
                <option value="Operasional">Operasional</option>
              </select>
            </div>

            <div>
              <label htmlFor="manage-unit" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Satuan <span className="text-[#DE3522]">*</span>
              </label>
              <input
                id="manage-unit"
                type="text"
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value);
                  if (errUnit) setErrUnit('');
                }}
                placeholder="Contoh: pcs, pack, kg, gram"
                className="field w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/20 focus:border-[#DE3522]"
              />
              {errUnit && <p className="mt-1.5 text-xs font-semibold text-red-700">{errUnit}</p>}
            </div>

            <div>
              <label htmlFor="manage-min" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Batas Minimum <span className="text-[#DE3522]">*</span>
              </label>
              <input
                id="manage-min"
                type="text"
                inputMode="decimal"
                value={minStock}
                onChange={(e) => {
                  setMinStock(e.target.value);
                  if (errMin) setErrMin('');
                }}
                placeholder="Contoh: 5"
                className="field w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/20 focus:border-[#DE3522]"
              />
              {errMin && <p className="mt-1.5 text-xs font-semibold text-red-700">{errMin}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary min-h-[44px] px-5 py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-70 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : editId ? 'Simpan Perubahan' : 'Tambah Item Baru'}
            </button>

            {editId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Batal Ubah
              </button>
            )}
          </div>
        </form>
      </section>

      <section aria-labelledby="master-list-title" className="card p-4 sm:p-6">
        <h2 id="master-list-title" className="text-base font-bold text-slate-900">
          Daftar Master Item ({items.length})
        </h2>
        <ul className="mt-4 divide-y divide-slate-100">
          {items.map((item, idx) => (
            <motion.li
              key={item.id}
              layout="position"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: { delay: Math.min(idx, 15) * 0.02 } }}
              className={`py-3.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-4 transition-colors ${
                editId === item.id ? 'bg-red-50/70 ring-1 ring-red-200' : 'hover:bg-slate-50'
              }`}
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  {item.category} · Satuan: {item.unit} · Batas minimum: {item.minStock}
                </p>
              </div>
              <button
                type="button"
                onClick={() => startEdit(item)}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ubah</span>
              </button>
            </motion.li>
          ))}
        </ul>
      </section>
    </div>
  );
}

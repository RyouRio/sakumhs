import React, { useEffect, useState } from 'react';
import { X, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { APIResponse, Category, Transaction, TransactionType } from '../types';
import { formatNumberInput, getTodayDateString, parseNumberInput } from '../utils/format';

interface TransactionModalProps {
  open: boolean;
  initialTransaction?: Transaction | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  initialTransaction,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useToast();
  const [type, setType] = useState<TransactionType>('expense');
  const [amountDisplay, setAmountDisplay] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [transactionDate, setTransactionDate] = useState(getTodayDateString());
  const [note, setNote] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    const loadCategories = async () => {
      try {
        const res = await api.get<APIResponse<Category[]>>('/categories');
        setCategories(res.data.data || []);
      } catch (err) {
        showToast(extractErrorMessage(err, 'Gagal memuat kategori'), 'error');
      }
    };
    loadCategories();
  }, [open, showToast]);

  useEffect(() => {
    if (!open) return;
    if (initialTransaction) {
      setType(initialTransaction.type);
      setAmountDisplay(formatNumberInput(String(Math.round(initialTransaction.amount))));
      setCategoryId(initialTransaction.category_id);
      setTransactionDate(initialTransaction.transaction_date.split('T')[0]);
      setNote(initialTransaction.note || '');
    } else {
      setType('expense');
      setAmountDisplay('');
      setCategoryId('');
      setTransactionDate(getTodayDateString());
      setNote('');
    }
  }, [open, initialTransaction]);

  const filteredCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!open) return;
    if (filteredCategories.length > 0) {
      const stillValid = filteredCategories.some((c) => c.id === categoryId);
      if (!stillValid) {
        setCategoryId(filteredCategories[0].id);
      }
    } else {
      setCategoryId('');
    }
  }, [type, categories, open, categoryId, filteredCategories]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseNumberInput(amountDisplay);

    if (numericAmount <= 0) {
      showToast('Nominal transaksi harus lebih dari Rp 0.', 'error');
      return;
    }
    if (!categoryId) {
      showToast('Silakan pilih kategori transaksi.', 'error');
      return;
    }
    if (!transactionDate) {
      showToast('Tanggal transaksi wajib diisi.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type,
        amount: numericAmount,
        category_id: Number(categoryId),
        transaction_date: transactionDate,
        note: note.trim(),
      };

      if (initialTransaction) {
        await api.put(`/transactions/${initialTransaction.id}`, payload);
        showToast('Transaksi berhasil diperbarui.', 'success');
      } else {
        await api.post('/transactions', payload);
        showToast('Transaksi berhasil dicatat!', 'success');
      }
      onSuccess();
      onClose();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal menyimpan transaksi.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-slate-900">
            {initialTransaction ? 'Ubah Catatan Transaksi' : 'Catat Transaksi Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Pilihan Tipe Transaksi */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Tipe Transaksi
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('expense')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-semibold transition ${
                  type === 'expense'
                    ? 'bg-rose-50 border-rose-500 text-rose-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <ArrowUpCircle className="w-4 h-4" />
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => setType('income')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-semibold transition ${
                  type === 'income'
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <ArrowDownCircle className="w-4 h-4" />
                Pemasukan
              </button>
            </div>
          </div>

          {/* Nominal (Rp) */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Nominal (Rp)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-semibold text-sm">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={amountDisplay}
                onChange={(e) => setAmountDisplay(formatNumberInput(e.target.value))}
                placeholder="0"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-semibold text-base focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                required
              />
            </div>
          </div>

          {/* Kategori */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Kategori
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              required
            >
              {filteredCategories.length === 0 ? (
                <option value="">Belum ada kategori</option>
              ) : (
                filteredCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Tanggal Transaksi */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Tanggal Transaksi
            </label>
            <input
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              required
            />
          </div>

          {/* Keterangan / Catatan */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Keterangan / Catatan <span className="text-slate-400 font-normal">(opsional)</span>
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={255}
              placeholder="Contoh: Makan siang di kantin, Kiriman bulan ini..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {submitting ? 'Menyimpan...' : initialTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

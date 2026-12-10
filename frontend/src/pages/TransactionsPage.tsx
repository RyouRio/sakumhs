import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, ReceiptText } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { APIResponse, Category, Transaction } from '../types';
import { formatRupiah, formatTanggalIndonesia, NAMA_BULAN } from '../utils/format';
import { TransactionModal } from '../components/TransactionModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';

export const TransactionsPage: React.FC = () => {
  const { showToast } = useToast();
  const now = new Date();

  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [search, setSearch] = useState('');

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await api.get<APIResponse<Category[]>>('/categories');
      setCategories(res.data.data || []);
    } catch {
      // silent
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('month', String(month));
      params.set('year', String(year));
      if (typeFilter) params.set('type', typeFilter);
      if (categoryFilter) params.set('category_id', categoryFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await api.get<APIResponse<Transaction[]>>(`/transactions?${params.toString()}`);
      setTransactions(res.data.data || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal memuat riwayat transaksi.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [month, year, typeFilter, categoryFilter, search, showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleDelete = async () => {
    if (!deletingTx) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/transactions/${deletingTx.id}`);
      showToast('Transaksi berhasil dihapus.', 'success');
      setDeletingTx(null);
      loadTransactions();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal menghapus transaksi.'), 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const yearOptions = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Riwayat Transaksi</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daftar lengkap pemasukan & pengeluaran pada {NAMA_BULAN[month - 1]} {year}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTx(null);
            setTxModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold shadow-sm hover:bg-indigo-700 transition"
        >
          <Plus className="w-4 h-4" />
          + Catat Transaksi
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari catatan atau kategori..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Semua Tipe</option>
          <option value="income">Pemasukan</option>
          <option value="expense">Pengeluaran</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Semua Kategori</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name} ({cat.type === 'income' ? 'Masuk' : 'Keluar'})
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none"
          >
            {NAMA_BULAN.map((nama, i) => (
              <option key={nama} value={i + 1}>
                {nama}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-2.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabel / Daftar Transaksi */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat riwayat transaksi...</div>
        ) : transactions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ReceiptText}
              title="Belum ada catatan transaksi"
              description="Tidak ada transaksi yang cocok dengan filter ini. Klik tombol di bawah untuk mencatat transaksi baru."
              actionLabel="+ Catat Transaksi"
              onAction={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Tanggal</th>
                  <th className="py-3.5 px-5">Kategori</th>
                  <th className="py-3.5 px-5">Keterangan</th>
                  <th className="py-3.5 px-5 text-right">Nominal</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-5 whitespace-nowrap text-slate-600">
                      {formatTanggalIndonesia(tx.transaction_date)}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          tx.type === 'income'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {tx.category?.name || 'Kategori'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-slate-800 max-w-xs truncate">
                      {tx.note || <span className="text-slate-400 italic">Tanpa catatan</span>}
                    </td>
                    <td
                      className={`py-3.5 px-5 whitespace-nowrap text-right font-bold ${
                        tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'} {formatRupiah(tx.amount)}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTx(tx);
                            setTxModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition"
                          title="Edit transaksi"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTx(tx)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                          title="Hapus transaksi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TransactionModal
        open={txModalOpen}
        initialTransaction={editingTx}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSuccess={loadTransactions}
      />

      <ConfirmModal
        open={!!deletingTx}
        title="Hapus Catatan Transaksi?"
        message={`Apakah Anda yakin ingin menghapus transaksi "${
          deletingTx?.note || deletingTx?.category?.name || 'ini'
        }" sebesar ${deletingTx ? formatRupiah(deletingTx.amount) : ''}?`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
};

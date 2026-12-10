import React, { useCallback, useEffect, useState } from 'react';
import { Plus, PiggyBank, Pencil, Trash2, X } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { APIResponse, Budget, Category } from '../types';
import { formatNumberInput, formatRupiah, NAMA_BULAN, parseNumberInput } from '../utils/format';
import { EmptyState } from '../components/EmptyState';
import { ConfirmModal } from '../components/ConfirmModal';

export const BudgetsPage: React.FC = () => {
  const { showToast } = useToast();
  const now = new Date();

  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [amountLimitDisplay, setAmountLimitDisplay] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deletingBudget, setDeletingBudget] = useState<Budget | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, cRes] = await Promise.all([
        api.get<APIResponse<Budget[]>>(`/budgets?month=${month}&year=${year}`),
        api.get<APIResponse<Category[]>>('/categories?type=expense'),
      ]);
      setBudgets(bRes.data.data || []);
      setExpenseCategories(cRes.data.data || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal memuat anggaran bulanan.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [month, year, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingBudget(null);
    setSelectedCategoryId('');
    setAmountLimitDisplay('');
    setModalOpen(true);
  };

  const openEditModal = (b: Budget) => {
    setEditingBudget(b);
    setSelectedCategoryId(b.category_id ? String(b.category_id) : '');
    setAmountLimitDisplay(formatNumberInput(String(Math.round(b.amount_limit))));
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const limit = parseNumberInput(amountLimitDisplay);
    if (limit <= 0) {
      showToast('Batas anggaran harus lebih dari Rp 0.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (editingBudget) {
        await api.put(`/budgets/${editingBudget.id}`, { amount_limit: limit });
        showToast('Anggaran berhasil diperbarui.', 'success');
      } else {
        await api.post('/budgets', {
          category_id: selectedCategoryId ? Number(selectedCategoryId) : null,
          month,
          year,
          amount_limit: limit,
        });
        showToast('Anggaran bulanan berhasil ditetapkan!', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal menyimpan anggaran.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingBudget) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/budgets/${deletingBudget.id}`);
      showToast('Anggaran berhasil dihapus.', 'success');
      setDeletingBudget(null);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal menghapus anggaran.'), 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const yearOptions = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Anggaran Bulanan</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Atur batas maksimal pengeluaran untuk {NAMA_BULAN[month - 1]} {year}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="text-sm font-medium text-slate-700 bg-transparent focus:outline-none"
            >
              {NAMA_BULAN.map((nama, idx) => (
                <option key={nama} value={idx + 1}>
                  {nama}
                </option>
              ))}
            </select>
            <span className="text-slate-300">|</span>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="text-sm font-medium text-slate-700 bg-transparent focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold shadow-sm hover:bg-indigo-700 transition"
          >
            <Plus className="w-4 h-4" />
            Tetapkan Anggaran
          </button>
        </div>
      </div>

      {/* Legenda Warna Status */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
        <span className="font-semibold text-slate-700">Indikator Progres:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Aman (&lt; 70%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Peringatan (70% – 90%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Kritis / Melebihi (&gt; 90%)
        </span>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Memuat daftar anggaran...
        </div>
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="Belum ada anggaran untuk bulan ini"
          description="Tetapkan anggaran keseluruhan bulanan atau per kategori agar pengeluaranmu tetap terkendali."
          actionLabel="Tetapkan Anggaran Pertama"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgets.map((b) => {
            const barColor =
              b.status === 'danger'
                ? 'bg-rose-500'
                : b.status === 'warning'
                ? 'bg-amber-500'
                : 'bg-emerald-500';

            const badgeColor =
              b.status === 'danger'
                ? 'bg-rose-50 text-rose-700'
                : b.status === 'warning'
                ? 'bg-amber-50 text-amber-700'
                : 'bg-emerald-50 text-emerald-700';

            return (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-medium text-slate-400">
                      {b.category_id === null ? 'Anggaran Total' : 'Anggaran Kategori'}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{b.category_name}</h3>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${badgeColor}`}>
                      {b.percentage}%
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditModal(b)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                      title="Ubah batas anggaran"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBudget(b)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Hapus anggaran"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(b.percentage, 100)}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                    <div>
                      <p className="text-slate-400">Terpakai</p>
                      <p className="font-semibold text-slate-800">{formatRupiah(b.spent_amount)}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Batas</p>
                      <p className="font-semibold text-slate-800">{formatRupiah(b.amount_limit)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-slate-400">
                        {b.remaining_amount >= 0 ? 'Sisa' : 'Melebihi'}
                      </p>
                      <p
                        className={`font-bold ${
                          b.remaining_amount >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {formatRupiah(Math.abs(b.remaining_amount))}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Anggaran */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-slate-900">
                {editingBudget ? 'Ubah Batas Anggaran' : 'Tetapkan Anggaran Bulanan'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingBudget && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Target Anggaran
                  </label>
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Anggaran Keseluruhan Bulanan</option>
                    {expenseCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        Kategori: {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Batas Maksimal Pengeluaran (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-semibold text-sm">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={amountLimitDisplay}
                    onChange={(e) => setAmountLimitDisplay(formatNumberInput(e.target.value))}
                    placeholder="Contoh: 1.500.000"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Anggaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deletingBudget}
        title="Hapus Anggaran?"
        message={`Apakah Anda yakin ingin menghapus anggaran "${deletingBudget?.category_name}" untuk ${NAMA_BULAN[month - 1]} ${year}?`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeletingBudget(null)}
      />
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Tags, X } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { APIResponse, Category, TransactionType } from '../types';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';

export const CategoriesPage: React.FC = () => {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [submitting, setSubmitting] = useState(false);

  const [deletingCat, setDeletingCat] = useState<Category | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<APIResponse<Category[]>>('/categories');
      setCategories(res.data.data || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal memuat daftar kategori.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreateModal = (defaultType: TransactionType = 'expense') => {
    setEditingCat(null);
    setName('');
    setType(defaultType);
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCat(cat);
    setName(cat.name);
    setType(cat.type);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Nama kategori wajib diisi.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (editingCat) {
        await api.put(`/categories/${editingCat.id}`, { name: name.trim(), type });
        showToast('Kategori berhasil diperbarui.', 'success');
      } else {
        await api.post('/categories', { name: name.trim(), type });
        showToast('Kategori baru berhasil ditambahkan.', 'success');
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal menyimpan kategori.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingCat) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/categories/${deletingCat.id}`);
      showToast('Kategori berhasil dihapus.', 'success');
      setDeletingCat(null);
      loadCategories();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal menghapus kategori.'), 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const expenseList = categories.filter((c) => c.type === 'expense');
  const incomeList = categories.filter((c) => c.type === 'income');

  const renderCategorySection = (title: string, list: Category[], catType: TransactionType) => (
    <div className="bg-white rounded-2xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              catType === 'income' ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <span className="text-xs text-slate-400">({list.length})</span>
        </div>
        <button
          type="button"
          onClick={() => openCreateModal(catType)}
          className="text-xs font-semibold text-indigo-600 hover:underline"
        >
          + Tambah
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="Belum ada kategori"
          description="Tambahkan kategori baru sesuai kebutuhanmu."
        />
      ) : (
        <div className="divide-y divide-slate-100">
          {list.map((cat) => (
            <div key={cat.id} className="py-3 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-800">{cat.name}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEditModal(cat)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                  title="Ubah kategori"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingCat(cat)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Hapus kategori"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kategori Transaksi</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola kategori pemasukan dan pengeluaran sesuai kebutuhan kuliahmu
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal('expense')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold shadow-sm hover:bg-indigo-700 transition"
        >
          <Plus className="w-4 h-4" />
          Tambah Kategori
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Memuat kategori...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {renderCategorySection('Kategori Pengeluaran', expenseList, 'expense')}
          {renderCategorySection('Kategori Pemasukan', incomeList, 'income')}
        </div>
      )}

      {/* Modal Tambah / Edit Kategori */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-slate-900">
                {editingCat ? 'Ubah Kategori' : 'Tambah Kategori Baru'}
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
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Tipe Kategori
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('expense')}
                    className={`py-2 rounded-xl border text-sm font-semibold ${
                      type === 'expense'
                        ? 'bg-rose-50 border-rose-500 text-rose-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Pengeluaran
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('income')}
                    className={`py-2 rounded-xl border text-sm font-semibold ${
                      type === 'income'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Pemasukan
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Nama Kategori
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Fotokopi & Print, Freelance..."
                  maxLength={80}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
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
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deletingCat}
        title="Hapus Kategori?"
        message={`Apakah Anda yakin ingin menghapus kategori "${deletingCat?.name}"? Kategori yang sudah memiliki transaksi tidak dapat dihapus.`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeletingCat(null)}
      />
    </div>
  );
};

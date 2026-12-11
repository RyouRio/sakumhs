import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Wallet,
  TrendingUp,
  TrendingDown,
  ReceiptText,
  PiggyBank,
  Pencil,
  Trash2,
  BarChart3,
  PieChart as PieChartIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  APIResponse,
  Budget,
  DashboardCharts,
  DashboardSummary,
  Transaction,
} from '../types';
import { formatRupiah, formatTanggalIndonesia, NAMA_BULAN } from '../utils/format';
import { TransactionModal } from '../components/TransactionModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { ReminderBanner } from '../components/ReminderBanner';
import { EmptyState } from '../components/EmptyState';

const PIE_COLORS = ['#4f46e5', '#06b6d4', '#f59e0b', '#ec4899', '#10b981', '#8b5cf6', '#ef4444'];

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const now = new Date();
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [chartPeriod, setChartPeriod] = useState<'daily' | 'monthly' | 'yearly'>('daily');
  const [dailyDays, setDailyDays] = useState<7 | 30>(7);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [charts, setCharts] = useState<DashboardCharts | null>(null);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, chartRes, budgetRes] = await Promise.all([
        api.get<APIResponse<DashboardSummary>>(`/dashboard/summary?month=${month}&year=${year}`),
        api.get<APIResponse<DashboardCharts>>(
          `/dashboard/charts?period=${chartPeriod}&days=${dailyDays}&month=${month}&year=${year}`
        ),
        api.get<APIResponse<Budget[]>>(`/budgets?month=${month}&year=${year}`),
      ]);
      setSummary(sumRes.data.data);
      setCharts(chartRes.data.data);
      setBudgets(budgetRes.data.data || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal memuat data dashboard.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [month, year, chartPeriod, dailyDays, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDeleteTx = async () => {
    if (!deletingTx) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/transactions/${deletingTx.id}`);
      showToast('Transaksi berhasil dihapus.', 'success');
      setDeletingTx(null);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal menghapus transaksi.'), 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const yearOptions = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  const hasTrendData =
    charts?.trend?.some((t) => t.income > 0 || t.expense > 0) ?? false;

  return (
    <div className="space-y-6">
      {/* Header & Tombol Aksi Utama */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Halo, {user?.name?.split(' ')[0] || 'Mahasiswa'}!
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ringkasan keuanganmu untuk {NAMA_BULAN[month - 1]} {year}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Pemilih Bulan & Tahun */}
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="text-sm font-medium text-slate-700 bg-transparent focus:outline-none"
              aria-label="Pilih Bulan"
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
              aria-label="Pilih Tahun"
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
            onClick={() => {
              setEditingTx(null);
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold shadow-sm hover:bg-indigo-700 transition"
          >
            <Plus className="w-4 h-4" />
            + Catat Transaksi
          </button>
        </div>
      </div>

      {/* Banner Pengingat & Peringatan Anggaran */}
      {summary && (
        <ReminderBanner
          budgetAlerts={summary.budget_alerts || []}
          dailyReminder={summary.daily_reminder}
          onQuickAdd={() => {
            setEditingTx(null);
            setTxModalOpen(true);
          }}
        />
      )}

      {/* Kartu Ringkasan Saldo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 text-white rounded-2xl p-5 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-indigo-100">
              Total Saldo Saat Ini
            </span>
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold mt-3">
            {loading ? '...' : formatRupiah(summary?.current_balance ?? 0)}
          </p>
          <p className="text-xs text-indigo-100 mt-1.5">Akumulasi seluruh pemasukan − pengeluaran</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pemasukan Bulan Ini
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-600 mt-3">
            {loading ? '...' : formatRupiah(summary?.monthly_income ?? 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {NAMA_BULAN[month - 1]} {year}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pengeluaran Bulan Ini
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <TrendingDown className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-rose-600 mt-3">
            {loading ? '...' : formatRupiah(summary?.monthly_expense ?? 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {NAMA_BULAN[month - 1]} {year}
          </p>
        </div>
      </div>

      {/* Grafik Tren & Proporsi Kategori */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Grafik Tren */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Tren Pemasukan & Pengeluaran</h2>
              <p className="text-xs text-slate-500">Pantau arus kas berdasarkan rentang waktu</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['daily', 'monthly', 'yearly'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setChartPeriod(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    chartPeriod === p
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {p === 'daily' ? 'Harian' : p === 'monthly' ? 'Bulanan' : 'Tahunan'}
                </button>
              ))}
              {chartPeriod === 'daily' && (
                <select
                  value={dailyDays}
                  onChange={(e) => setDailyDays(Number(e.target.value) as 7 | 30)}
                  className="ml-1 px-2 py-1.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 focus:outline-none"
                >
                  <option value={7}>7 Hari</option>
                  <option value={30}>30 Hari</option>
                </select>
              )}
            </div>
          </div>

          {!hasTrendData ? (
            <EmptyState
              icon={BarChart3}
              title="Belum ada data grafik"
              description="Catat pemasukan atau pengeluaran pertamamu untuk melihat tren keuangan di sini."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts?.trend || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => (v >= 1000000 ? `${(v / 1000000).toFixed(1)}jt` : v >= 1000 ? `${v / 1000}rb` : v)}
                  />
                  <Tooltip
                    formatter={(val: number) => formatRupiah(val)}
                    contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="income" name="Pemasukan" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Pengeluaran" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Grafik Proporsi Kategori Pengeluaran */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Proporsi Pengeluaran</h2>
            <p className="text-xs text-slate-500">
              Rincian kategori pada {NAMA_BULAN[month - 1]} {year}
            </p>
          </div>

          {!charts?.category_proportion?.length ? (
            <EmptyState
              icon={PieChartIcon}
              title="Belum ada pengeluaran"
              description="Belum ada transaksi pengeluaran pada bulan yang dipilih."
            />
          ) : (
            <div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.category_proportion}
                      dataKey="total_amount"
                      nameKey="category_name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {charts.category_proportion.map((entry, idx) => (
                        <Cell key={entry.category_id} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatRupiah(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2 max-h-32 overflow-y-auto pr-1">
                {charts.category_proportion.map((item, idx) => (
                  <div key={item.category_id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="text-slate-700 truncate">{item.category_name}</span>
                    </div>
                    <span className="font-semibold text-slate-900 shrink-0 ml-2">
                      {item.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Ringkasan Anggaran & Transaksi Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Progres Anggaran Bulan Ini */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Anggaran Bulanan</h2>
              <p className="text-xs text-slate-500">
                Batas pengeluaran {NAMA_BULAN[month - 1]} {year}
              </p>
            </div>
            <Link to="/anggaran" className="text-xs font-semibold text-indigo-600 hover:underline">
              Atur Anggaran →
            </Link>
          </div>

          {budgets.length === 0 ? (
            <EmptyState
              icon={PiggyBank}
              title="Belum ada anggaran"
              description="Tetapkan batas pengeluaran bulanan agar uang sakumu tidak cepat habis."
              actionLabel="Atur Anggaran"
              onAction={() => navigate('/anggaran')}
            />
          ) : (
            <div className="space-y-4">
              {budgets.slice(0, 4).map((b) => {
                const barColor =
                  b.status === 'danger'
                    ? 'bg-rose-500'
                    : b.status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';
                const badgeColor =
                  b.status === 'danger'
                    ? 'text-rose-700 bg-rose-50'
                    : b.status === 'warning'
                    ? 'text-amber-700 bg-amber-50'
                    : 'text-emerald-700 bg-emerald-50';

                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-800">{b.category_name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${badgeColor}`}>
                        {b.percentage}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${Math.min(b.percentage, 100)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Terpakai: {formatRupiah(b.spent_amount)}</span>
                      <span>
                        {b.remaining_amount >= 0
                          ? `Sisa: ${formatRupiah(b.remaining_amount)}`
                          : `Lebih: ${formatRupiah(Math.abs(b.remaining_amount))}`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Riwayat Transaksi Terbaru */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Transaksi Terbaru</h2>
              <p className="text-xs text-slate-500">
                Catatan terakhir pada {NAMA_BULAN[month - 1]} {year}
              </p>
            </div>
            <Link to="/transaksi" className="text-xs font-semibold text-indigo-600 hover:underline">
              Lihat Semua →
            </Link>
          </div>

          {!summary?.recent_transactions?.length ? (
            <EmptyState
              icon={ReceiptText}
              title="Belum ada transaksi"
              description="Yuk mulai catat pemasukan atau pengeluaranmu hari ini!"
              actionLabel="+ Catat Transaksi"
              onAction={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.recent_transactions.map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-block px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                        {tx.category?.name || 'Kategori'}
                      </span>
                      <span className="text-xs text-slate-400">
                        {formatTanggalIndonesia(tx.transaction_date)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 font-medium truncate mt-1">
                      {tx.note || '-'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-sm font-bold ${
                        tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'} {formatRupiah(tx.amount)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTx(tx);
                          setTxModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                        title="Ubah transaksi"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingTx(tx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Hapus transaksi"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal Tambah/Edit Transaksi */}
      <TransactionModal
        open={txModalOpen}
        initialTransaction={editingTx}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSuccess={loadData}
      />

      {/* Modal Konfirmasi Hapus */}
      <ConfirmModal
        open={!!deletingTx}
        title="Hapus Catatan Transaksi?"
        message={`Apakah Anda yakin ingin menghapus transaksi "${
          deletingTx?.note || deletingTx?.category?.name || 'ini'
        }" sebesar ${deletingTx ? formatRupiah(deletingTx.amount) : ''}? Saldo dan progres anggaran akan otomatis diperbarui.`}
        loading={deleteLoading}
        onConfirm={handleDeleteTx}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
};

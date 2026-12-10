import React from 'react';
import { AlertTriangle, BellRing, Plus } from 'lucide-react';
import { BudgetAlert, DailyReminderStatus } from '../types';
import { formatRupiah } from '../utils/format';

interface ReminderBannerProps {
  budgetAlerts: BudgetAlert[];
  dailyReminder?: DailyReminderStatus;
  onQuickAdd: () => void;
}

export const ReminderBanner: React.FC<ReminderBannerProps> = ({
  budgetAlerts,
  dailyReminder,
  onQuickAdd,
}) => {
  if (budgetAlerts.length === 0 && !dailyReminder?.should_remind) {
    return null;
  }

  return (
    <div className="space-y-3">
      {/* Peringatan Batas Anggaran >= 80% */}
      {budgetAlerts.map((alert) => (
        <div
          key={alert.budget_id}
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border ${
            alert.is_exceeded
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                alert.is_exceeded ? 'text-rose-600' : 'text-amber-600'
              }`}
            />
            <div className="text-sm">
              <p className="font-semibold">
                {alert.is_exceeded
                  ? `Anggaran "${alert.category_name}" telah melebihi batas!`
                  : `Peringatan Anggaran "${alert.category_name}" (${alert.percentage}% terpakai)`}
              </p>
              <p className="text-xs mt-0.5 opacity-90">
                Terpakai {formatRupiah(alert.spent_amount)} dari batas {formatRupiah(alert.amount_limit)}.
              </p>
            </div>
          </div>
        </div>
      ))}

      {/* Pengingat Pencatatan Harian */}
      {dailyReminder?.should_remind && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border bg-indigo-50 border-indigo-200 text-indigo-900">
          <div className="flex items-start gap-3">
            <BellRing className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">Belum ada catatan transaksi hari ini</p>
              <p className="text-xs text-indigo-700 mt-0.5">
                Yuk catat pemasukan atau pengeluaranmu hari ini agar keuangan tetap terkontrol! (Jadwal pengingat:{' '}
                {dailyReminder.time.slice(0, 5)})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onQuickAdd}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            Catat Sekarang
          </button>
        </div>
      )}
    </div>
  );
};

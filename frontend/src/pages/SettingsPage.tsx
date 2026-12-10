import React, { useEffect, useState } from 'react';
import { Bell, Clock, Save, User as UserIcon, Sparkles } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { APIResponse, User } from '../types';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setReminderEnabled(user.reminder_enabled);
      setReminderTime((user.reminder_time || '20:00:00').slice(0, 5));
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put<APIResponse<User>>('/auth/reminder-settings', {
        reminder_enabled: reminderEnabled,
        reminder_time: reminderTime,
      });
      await refreshUser();
      showToast('Pengaturan pengingat harian berhasil disimpan.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Gagal menyimpan pengaturan.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTestBrowserNotification = async () => {
    if (!('Notification' in window)) {
      showToast('Browser ini tidak mendukung notifikasi desktop.', 'error');
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      new Notification('SakuMhs - Pengingat Harian', {
        body: 'Jangan lupa catat pemasukan dan pengeluaranmu hari ini ya!',
      });
      showToast('Notifikasi uji coba berhasil dikirim!', 'success');
    } else {
      showToast('Izin notifikasi browser ditolak.', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pengingat & Akun</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Atur jadwal pengingat pencatatan harian dan informasi akunmu
        </p>
      </div>

      {/* Informasi Akun */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <UserIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Profil Mahasiswa</h2>
            <p className="text-xs text-slate-500">Informasi akun yang sedang aktif</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="bg-slate-50 rounded-xl p-3.5">
            <p className="text-xs text-slate-400">Nama Lengkap</p>
            <p className="font-semibold text-slate-900 mt-0.5">{user?.name}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3.5">
            <p className="text-xs text-slate-400">Email</p>
            <p className="font-semibold text-slate-900 mt-0.5">{user?.email}</p>
          </div>
        </div>
      </div>

      {/* Pengaturan Pengingat Harian */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Pengingat Pencatatan Harian</h2>
            <p className="text-xs text-slate-500">
              Dapatkan pengingat di Dashboard jika kamu belum mencatat transaksi hari ini
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-100">
          <div>
            <p className="text-sm font-semibold text-slate-800">Aktifkan Pengingat Harian</p>
            <p className="text-xs text-slate-500">
              Tampilkan banner pengingat apabila belum ada catatan transaksi pada hari tersebut
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600" />
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Jam Pengingat Favorit
          </label>
          <div className="relative max-w-xs">
            <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              disabled={!reminderEnabled}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleTestBrowserNotification}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Uji Notifikasi Browser
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>
    </div>
  );
};

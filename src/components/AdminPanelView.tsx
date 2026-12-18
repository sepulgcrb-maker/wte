import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import * as XLSX from 'xlsx';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  Inbox,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_PROJECT_CONFIG } from '../data/defaultProjectData';
import type {
  PartnershipRequest,
  ProjectConfig,
  WebsiteAccessEventType,
  WebsiteAccessLogEntry,
} from '../types/project';
import {
  computeProjectFinancials,
  formatIDRMiliar,
  formatNumberID,
  formatPercent,
} from '../utils/financialEngine';

interface AdminPanelViewProps {
  config: ProjectConfig;
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
  onConfigSaved: (next: ProjectConfig) => void;
  onBackToPortal: () => void;
}

interface AdminAuthStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
  authenticated: boolean;
}

type AdminTab = 'operations' | 'pricing' | 'capex' | 'opex' | 'company' | 'partnerships' | 'accesslog';

export function AdminPanelView({
  config,
  adminToken,
  onAdminTokenChange,
  onConfigSaved,
  onBackToPortal,
}: AdminPanelViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('operations');
  const [draft, setDraft] = useState<ProjectConfig>(config);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);

  const [currentPinChange, setCurrentPinChange] = useState('');
  const [newPinChange, setNewPinChange] = useState('');
  const [confirmNewPinChange, setConfirmNewPinChange] = useState('');
  const [changingPin, setChangingPin] = useState(false);

  const [partnerships, setPartnerships] = useState<PartnershipRequest[]>([]);
  const [loadingPartnerships, setLoadingPartnerships] = useState(false);

  const [accessLogs, setAccessLogs] = useState<WebsiteAccessLogEntry[]>([]);
  const [loadingAccessLogs, setLoadingAccessLogs] = useState(false);
  const [accessFilter, setAccessFilter] = useState<'ALL' | WebsiteAccessEventType>('ALL');
  const [accessSearch, setAccessSearch] = useState('');
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [clearingLogs, setClearingLogs] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const checkAuthStatus = async (tokenOverride?: string | null) => {
    setAuthChecking(true);
    const activeToken = tokenOverride !== undefined ? tokenOverride : adminToken;
    try {
      const res = await fetch('/api/admin/auth/status', {
        headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : undefined,
      });
      if (res.ok) {
        const data = (await res.json()) as AdminAuthStatus;
        setAuthStatus(data);
        if (!data.authenticated && activeToken) {
          onAdminTokenChange(null);
        }
      }
    } catch {
      setAuthStatus({ configured: true, source: 'env', authenticated: false });
    } finally {
      setAuthChecking(false);
    }
  };

  useEffect(() => {
    checkAuthStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  const loadPartnerships = async (tokenOverride?: string) => {
    const activeToken = tokenOverride ?? adminToken;
    if (!activeToken) return;
    setLoadingPartnerships(true);
    try {
      const res = await fetch('/api/partnerships', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        onAdminTokenChange(null);
        return;
      }
      if (res.ok) {
        const list = (await res.json()) as PartnershipRequest[];
        setPartnerships(list);
      }
    } catch {
      // ignore fetch error
    } finally {
      setLoadingPartnerships(false);
    }
  };

  const loadAccessLogs = async (tokenOverride?: string) => {
    const activeToken = tokenOverride ?? adminToken;
    if (!activeToken) return;
    setLoadingAccessLogs(true);
    try {
      const res = await fetch('/api/site-access/logs', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        onAdminTokenChange(null);
        return;
      }
      if (res.ok) {
        const list = (await res.json()) as WebsiteAccessLogEntry[];
        setAccessLogs(list);
      }
    } catch {
      // ignore fetch error
    } finally {
      setLoadingAccessLogs(false);
    }
  };

  useEffect(() => {
    if (authStatus?.authenticated && adminToken) {
      loadPartnerships(adminToken);
      loadAccessLogs(adminToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authStatus?.authenticated, adminToken]);

  const handlePinLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'PIN Admin tidak sesuai.');
      }
      setPinInput('');
      onAdminTokenChange(data.token as string);
      await checkAuthStatus(data.token as string);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal memverifikasi PIN Admin.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handlePinSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput, confirmPin: confirmPinInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menetapkan PIN Admin.');
      }
      setPinInput('');
      setConfirmPinInput('');
      onAdminTokenChange(data.token as string);
      await checkAuthStatus(data.token as string);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menetapkan PIN Admin.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLockAdmin = async () => {
    try {
      if (adminToken) {
        await fetch('/api/admin/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      }
    } catch {
      // ignore network error on logout
    } finally {
      onAdminTokenChange(null);
      setPartnerships([]);
      setAccessLogs([]);
      setStatusMsg(null);
      setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
    }
  };

  const handleChangePin = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setChangingPin(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/auth/change-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          currentPin: currentPinChange,
          newPin: newPinChange,
          confirmNewPin: confirmNewPinChange,
        }),
      });
      const data = await res.json();
      if (res.status === 401 && data.error?.includes('Sesi')) {
        onAdminTokenChange(null);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengganti PIN Admin.');
      }
      setCurrentPinChange('');
      setNewPinChange('');
      setConfirmNewPinChange('');
      setStatusMsg({ type: 'ok', text: 'PIN Admin berhasil diperbarui dan tersimpan aman.' });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengganti PIN Admin.',
      });
    } finally {
      setChangingPin(false);
    }
  };

  const previewFinancials = useMemo(() => computeProjectFinancials(draft), [draft]);

  const handleSave = async () => {
    if (!adminToken) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (res.status === 401) {
        onAdminTokenChange(null);
        throw new Error(data.error || 'Sesi Admin telah berakhir. Silakan masukkan PIN ulang.');
      }
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan konfigurasi ke database.');
      }
      onConfigSaved(data as ProjectConfig);
      setDraft(data as ProjectConfig);
      setStatusMsg({
        type: 'ok',
        text: 'Perubahan tersimpan ke database server dan seluruh dashboard telah diperbarui otomatis.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    if (!adminToken) return;
    setResetting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/config/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (res.status === 401) {
        onAdminTokenChange(null);
        throw new Error(data.error || 'Sesi Admin telah berakhir.');
      }
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mereset konfigurasi.');
      }
      onConfigSaved(data as ProjectConfig);
      setDraft(data as ProjectConfig);
      setStatusMsg({
        type: 'ok',
        text: 'Seluruh parameter telah dikembalikan ke data dasar default WTE 300 TPD.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mereset data.',
      });
    } finally {
      setResetting(false);
    }
  };

  const handleClearAccessLogs = async () => {
    if (!adminToken) return;
    setClearingLogs(true);
    try {
      const res = await fetch('/api/site-access/logs', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onAdminTokenChange(null);
        return;
      }
      if (res.ok) {
        const next = (await res.json()) as WebsiteAccessLogEntry[];
        setAccessLogs(next);
        setConfirmClearLogs(false);
        setStatusMsg({
          type: 'ok',
          text: 'Riwayat log aktivitas masuk website berhasil dibersihkan.',
        });
      }
    } catch {
      setStatusMsg({
        type: 'err',
        text: 'Gagal membersihkan riwayat log aktivitas website.',
      });
    } finally {
      setClearingLogs(false);
    }
  };

  const filteredAccessLogs = useMemo(() => {
    const q = accessSearch.trim().toLowerCase();
    return accessLogs.filter((entry) => {
      if (accessFilter !== 'ALL' && entry.eventType !== accessFilter) return false;
      if (!q) return true;
      return (
        entry.actorLabel.toLowerCase().includes(q) ||
        entry.actorRole.toLowerCase().includes(q) ||
        entry.portalView.toLowerCase().includes(q) ||
        entry.ipAddress.toLowerCase().includes(q) ||
        entry.browserSummary.toLowerCase().includes(q) ||
        entry.deviceType.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q)
      );
    });
  }, [accessLogs, accessFilter, accessSearch]);

  const accessSummary = useMemo(() => {
    const siteVisits = accessLogs.filter((l) => l.eventType === 'SITE_VISIT').length;
    const uniqueSessions = new Set(
      accessLogs.filter((l) => l.sessionId && !l.sessionId.endsWith('-auth')).map((l) => l.sessionId)
    ).size;
    const authSuccess = accessLogs.filter(
      (l) => l.eventType === 'ADMIN_LOGIN' || l.eventType === 'ROLE_LOGIN'
    ).length;
    const authFailed = accessLogs.filter(
      (l) => l.eventType === 'ADMIN_LOGIN_FAILED' || l.eventType === 'ROLE_LOGIN_FAILED'
    ).length;
    return { siteVisits, uniqueSessions, authSuccess, authFailed };
  }, [accessLogs]);

  const handleExportAccessLogsExcel = () => {
    const safeCell = (val: string) =>
      /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
    const rows = filteredAccessLogs.map((entry) => ({
      Waktu: new Date(entry.timestamp).toLocaleString('id-ID'),
      'Jenis Aktivitas': entry.eventType,
      'Menu / Halaman': safeCell(entry.portalView),
      Peran: safeCell(entry.actorRole),
      Identitas: safeCell(entry.actorLabel),
      'Alamat IP': safeCell(entry.ipAddress),
      Perangkat: safeCell(entry.deviceType),
      'Browser & OS': safeCell(entry.browserSummary),
      Referrer: safeCell(entry.referrer),
      Keterangan: safeCell(entry.detail),
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Log Aktivitas Website');
    XLSX.writeFile(wb, `Log_Aktivitas_Website_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleDeletePartnership = async (id: string) => {
    if (!adminToken) return;
    try {
      const res = await fetch(`/api/partnerships/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onAdminTokenChange(null);
        return;
      }
      if (res.ok) {
        setPartnerships((prev) => prev.filter((p) => p.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const handleLogoFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      setStatusMsg({ type: 'err', text: 'Ukuran file logo maksimal 300 KB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({
          ...prev,
          company: { ...prev.company, logoImageUrl: reader.result as string },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  if (authChecking) {
    return (
      <div className="bg-slate-50 min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-3">
          <Lock className="h-7 w-7 text-navy-900 mx-auto" />
          <p className="text-sm font-semibold text-navy-900">
            Memeriksa status akses keamanan Admin Panel...
          </p>
        </div>
      </div>
    );
  }

  if (!authStatus?.authenticated) {
    const isSetupMode = authStatus ? !authStatus.configured : false;
    return (
      <div className="bg-slate-50 min-h-screen flex items-center justify-center px-4 py-14">
        <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 bg-[#0B192C] text-white">
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-white mb-4 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Portal Utama
            </button>
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600/20 border border-emerald-400/30 text-emerald-300 shrink-0">
                {isSetupMode ? <KeyRound className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </span>
              <div>
                <h1 className="font-display text-lg font-bold text-white">
                  {isSetupMode ? 'Buat PIN Admin Panel (Setup Awal)' : 'Akses Terbatas Admin Panel'}
                </h1>
                <p className="text-xs text-slate-300 mt-0.5">
                  {config.company.companyName}
                </p>
              </div>
            </div>
          </div>

          <form
            onSubmit={isSetupMode ? handlePinSetup : handlePinLogin}
            className="p-6 space-y-4"
          >
            <p className="text-xs text-slate-600 leading-relaxed">
              {isSetupMode
                ? 'PIN Admin belum dikonfigurasi pada server. Tetapkan PIN 4–12 digit angka untuk mengamankan pengaturan proyek, parameter finansial, dan kotak masuk kemitraan.'
                : 'Masukkan PIN Admin (4–12 digit) untuk membuka dan mengelola parameter proyek WTE 300 TPD.'}
            </p>

            {authError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                {authError}
              </div>
            )}

            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isSetupMode ? 'PIN Admin Baru (4–12 digit angka)' : 'PIN Admin'}
              </span>
              <div className="relative">
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="\d{4,12}"
                  autoFocus
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                  placeholder="Masukkan 4–12 digit angka"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-slate-300 font-mono text-sm tracking-widest text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-900 cursor-pointer"
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            {isSetupMode && (
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Konfirmasi PIN Admin Baru
                </span>
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="\d{4,12}"
                  required
                  value={confirmPinInput}
                  onChange={(e) =>
                    setConfirmPinInput(e.target.value.replace(/[^\d]/g, '').slice(0, 12))
                  }
                  placeholder="Ulangi PIN Admin baru"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm tracking-widest text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {authSubmitting
                ? 'Memproses...'
                : isSetupMode
                  ? 'Tetapkan PIN & Masuk Admin Panel'
                  : 'Verifikasi & Masuk Admin Panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header Bar */}
        <div className="p-6 rounded-2xl bg-[#0B192C] text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-white mb-2 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Portal Utama
            </button>
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-emerald-400" />
              <h1 className="font-display text-2xl font-bold text-white">
                Admin Panel &amp; Manajemen Parameter Proyek
              </h1>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Terakhir diperbarui di database:{' '}
              {new Date(draft.updatedAt).toLocaleString('id-ID')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleLockAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-amber-200 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              Kunci Admin
            </button>
            <button
              type="button"
              onClick={handleResetDefault}
              disabled={resetting || saving}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {resetting ? 'Mereset...' : 'Reset Data Default'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || resetting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan ke Database'}
            </button>
          </div>
        </div>

        {/* Live Recalculated Preview Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <PreviewKpi label="Total Investment" value={formatIDRMiliar(previewFinancials.totalInvestment)} />
          <PreviewKpi label="Annual Revenue" value={formatIDRMiliar(previewFinancials.totalRevenue)} />
          <PreviewKpi label="Annual OPEX" value={formatIDRMiliar(previewFinancials.totalOpex)} />
          <PreviewKpi label="IRR 20 Tahun" value={formatPercent(previewFinancials.irrPercent)} />
          <PreviewKpi
            label="Simple Payback"
            value={`${formatNumberID(previewFinancials.simplePaybackYears, 2)} Thn`}
          />
        </div>

        {statusMsg && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center gap-2.5 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl">
          {(
            [
              { id: 'operations', label: 'Kapasitas & Asumsi Keuangan' },
              { id: 'pricing', label: 'Tarif Pemda & Harga Produk' },
              { id: 'capex', label: 'CAPEX' },
              { id: 'opex', label: 'OPEX' },
              { id: 'company', label: 'Profil, Logo & Kontak' },
              { id: 'partnerships', label: `Pengajuan Kemitraan (${partnerships.length})` },
              { id: 'accesslog', label: `Log Aktivitas Masuk (${accessLogs.length})` },
            ] as { id: AdminTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-navy-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Panels */}
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200">
          {activeTab === 'operations' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Parameter Kapasitas &amp; Asumsi Keuangan
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Perubahan kapasitas atau hari operasi akan menskalakan volume tahunan dan produksi
                  secara proporsional.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <NumberField
                  label="Kapasitas Sampah (ton/hari)"
                  value={draft.operations.capacityTpd}
                  onChange={(v) =>
                    setDraft({ ...draft, operations: { ...draft.operations, capacityTpd: v } })
                  }
                />
                <NumberField
                  label="Hari Operasi (hari/tahun)"
                  value={draft.operations.operatingDays}
                  onChange={(v) =>
                    setDraft({ ...draft, operations: { ...draft.operations, operatingDays: v } })
                  }
                />
                <NumberField
                  label="Jam Operasi (jam/hari)"
                  value={draft.operations.operatingHoursPerDay}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      operations: { ...draft.operations, operatingHoursPerDay: v },
                    })
                  }
                />
                <NumberField
                  label="Proyeksi Tahun (Tahun)"
                  value={draft.operations.projectionYears}
                  onChange={(v) =>
                    setDraft({ ...draft, operations: { ...draft.operations, projectionYears: v } })
                  }
                />
                <NumberField
                  label="Contingency Rate (contoh: 0.1 = 10%)"
                  step={0.01}
                  value={draft.operations.contingencyRate}
                  onChange={(v) =>
                    setDraft({ ...draft, operations: { ...draft.operations, contingencyRate: v } })
                  }
                />
                <NumberField
                  label="Modal Kerja (Bulan OPEX)"
                  value={draft.operations.workingCapitalMonths}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      operations: { ...draft.operations, workingCapitalMonths: v },
                    })
                  }
                />
                <NumberField
                  label="Tahun 1 Faktor Operasi (contoh: 0.7 = 70%)"
                  step={0.05}
                  value={draft.cashflowRules.year1RevenueFactor}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      cashflowRules: { ...draft.cashflowRules, year1RevenueFactor: v },
                    })
                  }
                />
                <NumberField
                  label="Tahun 1 Faktor OPEX (contoh: 0.9 = 90%)"
                  step={0.05}
                  value={draft.cashflowRules.year1OpexFactor}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      cashflowRules: { ...draft.cashflowRules, year1OpexFactor: v },
                    })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'pricing' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Tarif Layanan Pemda &amp; Harga Jual Produk
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Jasa angkut Pemda dan Tipping fee tetap dipisahkan sebagai dua pos pendapatan.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <NumberField
                  label="Jasa Angkut Pemda (Rp/ton)"
                  value={draft.pricing.pemdaTransportFeePerTon}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, pemdaTransportFeePerTon: v },
                    })
                  }
                />
                <NumberField
                  label="Tipping Fee Pengolahan (Rp/ton)"
                  value={draft.pricing.tippingFeePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, tippingFeePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual CBG (Rp/ton)"
                  value={draft.pricing.cbgPricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, cbgPricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual RDF (Rp/ton)"
                  value={draft.pricing.rdfPricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, rdfPricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual LDPE (Rp/ton)"
                  value={draft.pricing.ldpePricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, ldpePricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual PVC (Rp/ton)"
                  value={draft.pricing.pvcPricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, pvcPricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual Ferrous (Rp/ton)"
                  value={draft.pricing.ferrousPricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, ferrousPricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual Non-Ferrous (Rp/ton)"
                  value={draft.pricing.nonFerrousPricePerTon}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, nonFerrousPricePerTon: v },
                    })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'capex' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Komponen Capital Expenditure (CAPEX)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Contingency 10% dan Total Investasi akan terhitung otomatis dari subtotal CAPEX.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <NumberField
                  label="Mesin OGB setelah diskon 5% (Rp)"
                  value={draft.capex.ogbMachineryAfterDiscount}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      capex: { ...draft.capex, ogbMachineryAfterDiscount: v },
                    })
                  }
                />
                <NumberField
                  label="Konstruksi Sipil (Rp)"
                  value={draft.capex.civilConstruction}
                  onChange={(v) =>
                    setDraft({ ...draft, capex: { ...draft.capex, civilConstruction: v } })
                  }
                />
                <NumberField
                  label="Armada 40 Unit Compactor Truck (Rp)"
                  value={draft.capex.fleet40Units}
                  onChange={(v) =>
                    setDraft({ ...draft, capex: { ...draft.capex, fleet40Units: v } })
                  }
                />
                <NumberField
                  label="Engineering & Perizinan (Rp)"
                  value={draft.capex.engineeringAndPermitting}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      capex: { ...draft.capex, engineeringAndPermitting: v },
                    })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'opex' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Komponen Biaya Operasional Tahunan (OPEX)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Perubahan OPEX otomatis memperbarui Modal Kerja 12 bulan, Operating Surplus, IRR, dan NPV.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <NumberField
                  label="Listrik Lini Utama (Rp/thn)"
                  value={draft.opex.mainLineElectricity}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, mainLineElectricity: v } })
                  }
                />
                <NumberField
                  label="Listrik AD (Rp/thn)"
                  value={draft.opex.adElectricity}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, adElectricity: v } })
                  }
                />
                <NumberField
                  label="Tenaga Kerja Pabrik (Rp/thn)"
                  value={draft.opex.plantLabor}
                  onChange={(v) => setDraft({ ...draft, opex: { ...draft.opex, plantLabor: v } })}
                />
                <NumberField
                  label="Maintenance Pabrik (Rp/thn)"
                  value={draft.opex.plantMaintenance}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, plantMaintenance: v } })
                  }
                />
                <NumberField
                  label="Bahan Habis Pakai, Admin & Asuransi (Rp/thn)"
                  value={draft.opex.consumablesAdminInsurance}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      opex: { ...draft.opex, consumablesAdminInsurance: v },
                    })
                  }
                />
                <NumberField
                  label="Operator / Pengemudi Truk (Rp/thn)"
                  value={draft.opex.truckDrivers}
                  onChange={(v) => setDraft({ ...draft, opex: { ...draft.opex, truckDrivers: v } })}
                />
                <NumberField
                  label="BBM Armada (Rp/thn)"
                  value={draft.opex.fleetFuel}
                  onChange={(v) => setDraft({ ...draft, opex: { ...draft.opex, fleetFuel: v } })}
                />
                <NumberField
                  label="Maintenance Armada (Rp/thn)"
                  value={draft.opex.fleetMaintenance}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, fleetMaintenance: v } })
                  }
                />
                <NumberField
                  label="Administrasi & Dukungan Armada (Rp/thn)"
                  value={draft.opex.fleetAdminSupport}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, fleetAdminSupport: v } })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'company' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Identitas Perusahaan, Logo &amp; Informasi Kontak
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Seluruh header, footer, dokumen PDF, dan informasi kontak akan mengikuti data ini.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <TextField
                  label="Nama Perusahaan (Terkunci)"
                  value={draft.company.companyName}
                  readOnly
                  helperText="Nama perusahaan bersifat tetap dan tidak dapat diubah."
                  onChange={() => {}}
                />
                <TextField
                  label="Nama Proyek"
                  value={draft.company.projectName}
                  onChange={(v) =>
                    setDraft({ ...draft, company: { ...draft.company, projectName: v } })
                  }
                />
                <TextField
                  label="Teks Logo Brand (Header)"
                  value={draft.company.logoText}
                  onChange={(v) =>
                    setDraft({ ...draft, company: { ...draft.company, logoText: v } })
                  }
                />
                <TextField
                  label="Kantor Pusat / Lokasi"
                  value={draft.company.headquarters}
                  onChange={(v) =>
                    setDraft({ ...draft, company: { ...draft.company, headquarters: v } })
                  }
                />
                <TextField
                  label="Email Resmi"
                  value={draft.company.email}
                  onChange={(v) => setDraft({ ...draft, company: { ...draft.company, email: v } })}
                />
                <TextField
                  label="Nomor Telepon"
                  value={draft.company.phone}
                  onChange={(v) => setDraft({ ...draft, company: { ...draft.company, phone: v } })}
                />
                <TextField
                  label="Perwakilan / Divisi"
                  value={draft.company.representativeName}
                  onChange={(v) =>
                    setDraft({ ...draft, company: { ...draft.company, representativeName: v } })
                  }
                />
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Logo Perusahaan Aktif (Maks 300 KB)
                  </span>
                  <div className="flex items-center gap-3">
                    {draft.company.logoImageUrl && (
                      <img
                        src={draft.company.logoImageUrl}
                        alt={draft.company.companyName}
                        className="h-10 w-10 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                      />
                    )}
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-navy-900 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      Ganti File Logo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoFileUpload}
                        className="hidden"
                      />
                    </label>
                    {draft.company.logoImageUrl !== DEFAULT_PROJECT_CONFIG.company.logoImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            company: {
                              ...draft.company,
                              logoImageUrl: DEFAULT_PROJECT_CONFIG.company.logoImageUrl,
                            },
                          })
                        }
                        className="text-xs text-emerald-700 font-semibold hover:underline cursor-pointer"
                      >
                        Gunakan Logo FGI Default
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {authStatus.source === 'claimed' && (
                <form
                  onSubmit={handleChangePin}
                  className="pt-6 border-t border-slate-200 space-y-4"
                >
                  <div>
                    <h3 className="font-display text-sm font-bold text-navy-900">
                      Keamanan PIN Admin Panel
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ubah PIN akses Admin Panel (4–12 digit angka) kapan saja dengan memasukkan
                      PIN aktif saat ini.
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-4">
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        PIN Saat Ini
                      </span>
                      <input
                        type="password"
                        inputMode="numeric"
                        required
                        value={currentPinChange}
                        onChange={(e) =>
                          setCurrentPinChange(e.target.value.replace(/[^\d]/g, '').slice(0, 12))
                        }
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 font-mono text-sm text-navy-900"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        PIN Baru (4–12 digit)
                      </span>
                      <input
                        type="password"
                        inputMode="numeric"
                        required
                        value={newPinChange}
                        onChange={(e) =>
                          setNewPinChange(e.target.value.replace(/[^\d]/g, '').slice(0, 12))
                        }
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 font-mono text-sm text-navy-900"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Konfirmasi PIN Baru
                      </span>
                      <input
                        type="password"
                        inputMode="numeric"
                        required
                        value={confirmNewPinChange}
                        onChange={(e) =>
                          setConfirmNewPinChange(e.target.value.replace(/[^\d]/g, '').slice(0, 12))
                        }
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 font-mono text-sm text-navy-900"
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={changingPin}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {changingPin ? 'Menyimpan PIN...' : 'Perbarui PIN Admin'}
                  </button>
                </form>
              )}
            </div>
          )}

          {activeTab === 'partnerships' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-navy-900">
                    Kotak Masuk Pengajuan Kemitraan
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Daftar formulir yang dikirim melalui halaman Contact / Request Partnership.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadPartnerships()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingPartnerships ? 'animate-spin' : ''}`} />
                  Muat Ulang
                </button>
              </div>

              {partnerships.length === 0 ? (
                <div className="p-10 text-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
                  <Inbox className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">
                    Belum ada pengajuan kemitraan masuk
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Pengajuan yang dikirim dari formulir Request Partnership akan muncul di sini.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {partnerships.map((p) => (
                    <div key={p.id} className="p-4 bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs text-emerald-700 font-semibold">
                          {p.id} · {p.stakeholderType} · {new Date(p.createdAt).toLocaleString('id-ID')}
                        </p>
                        <h3 className="font-display font-bold text-navy-900 text-base">
                          {p.organizationName}
                        </h3>
                        <p className="text-xs text-slate-600">
                          Kontak: <strong>{p.contactPerson}</strong> ({p.roleTitle}) · {p.email} ·{' '}
                          {p.phone}
                        </p>
                        <p className="text-xs text-slate-500">Fokus: {p.interestFocus}</p>
                        <p className="text-sm text-slate-700 pt-1">{p.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePartnership(p.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'accesslog' && (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-navy-900/5 border border-navy-900/15 text-[11px] font-semibold text-navy-900 mb-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Akses Terbatas · Hanya Admin
                  </div>
                  <h2 className="font-display text-lg font-bold text-navy-900">
                    Log Aktivitas Masuk Website
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rekaman kunjungan portal, perpindahan menu, pengajuan kemitraan, serta percobaan masuk Admin dan stakeholder.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => loadAccessLogs()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingAccessLogs ? 'animate-spin' : ''}`} />
                    Muat Ulang
                  </button>
                  <button
                    type="button"
                    onClick={handleExportAccessLogsExcel}
                    disabled={filteredAccessLogs.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-600 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Export Excel
                  </button>
                  {!confirmClearLogs ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearLogs(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Bersihkan Log
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1">
                      <span className="text-[11px] font-semibold text-red-800">Hapus riwayat?</span>
                      <button
                        type="button"
                        onClick={handleClearAccessLogs}
                        disabled={clearingLogs}
                        className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-60"
                      >
                        {clearingLogs ? 'Menghapus...' : 'Ya, Hapus'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearLogs(false)}
                        className="px-2 py-1 rounded bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* KPI Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Kunjungan Masuk</span>
                    <Globe className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="font-display text-xl font-bold text-navy-900 tabular-nums mt-1">
                    {formatNumberID(accessSummary.siteVisits, 0)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Sesi Unik Tercatat</span>
                    <Activity className="h-4 w-4 text-navy-700" />
                  </div>
                  <p className="font-display text-xl font-bold text-navy-900 tabular-nums mt-1">
                    {formatNumberID(accessSummary.uniqueSessions, 0)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Login Berhasil</span>
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="font-display text-xl font-bold text-emerald-700 tabular-nums mt-1">
                    {formatNumberID(accessSummary.authSuccess, 0)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Percobaan Login Gagal</span>
                    <ShieldAlert className="h-4 w-4 text-red-600" />
                  </div>
                  <p
                    className={`font-display text-xl font-bold tabular-nums mt-1 ${
                      accessSummary.authFailed > 0 ? 'text-red-700' : 'text-navy-900'
                    }`}
                  >
                    {formatNumberID(accessSummary.authFailed, 0)}
                  </p>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="grid sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <select
                    value={accessFilter}
                    onChange={(e) => setAccessFilter(e.target.value as 'ALL' | WebsiteAccessEventType)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-navy-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    aria-label="Filter jenis aktivitas"
                  >
                    <option value="ALL">Semua Aktivitas ({accessLogs.length})</option>
                    <option value="SITE_VISIT">Kunjungan Masuk Website</option>
                    <option value="VIEW_CHANGE">Navigasi Menu Portal</option>
                    <option value="ADMIN_LOGIN">Login Admin Berhasil</option>
                    <option value="ROLE_LOGIN">Login Stakeholder (Investor/BUMD/Dev)</option>
                    <option value="ADMIN_LOGIN_FAILED">Percobaan PIN Admin Gagal</option>
                    <option value="ROLE_LOGIN_FAILED">Percobaan Kode Mitra Gagal</option>
                    <option value="PARTNERSHIP_SUBMIT">Pengajuan Kemitraan</option>
                  </select>
                </div>
                <div className="sm:col-span-8 relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={accessSearch}
                    onChange={(e) => setAccessSearch(e.target.value)}
                    placeholder="Cari alamat IP, perangkat/browser, peran, menu, atau keterangan..."
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-xs text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Activity Table */}
              {filteredAccessLogs.length === 0 ? (
                <div className="p-10 text-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
                  <Activity className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">
                    Belum ada catatan aktivitas yang sesuai filter
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Setiap pengunjung yang membuka website atau masuk ke portal akan terekam di sini secara otomatis.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-auto max-h-[520px] cashflow-scrollbar">
                    <table className="w-full min-w-[960px] text-xs border-collapse">
                      <thead className="bg-navy-900 text-white sticky top-0 z-10">
                        <tr>
                          <th className="text-left font-semibold px-3.5 py-3 whitespace-nowrap">Waktu</th>
                          <th className="text-left font-semibold px-3.5 py-3 whitespace-nowrap">Aktivitas</th>
                          <th className="text-left font-semibold px-3.5 py-3 whitespace-nowrap">Menu / Halaman</th>
                          <th className="text-left font-semibold px-3.5 py-3 whitespace-nowrap">Peran &amp; Identitas</th>
                          <th className="text-left font-semibold px-3.5 py-3 whitespace-nowrap">Alamat IP</th>
                          <th className="text-left font-semibold px-3.5 py-3 whitespace-nowrap">Perangkat &amp; Browser</th>
                          <th className="text-left font-semibold px-3.5 py-3">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {filteredAccessLogs.map((entry) => {
                          const eventLabel =
                            entry.eventType === 'SITE_VISIT'
                              ? 'Masuk Website'
                              : entry.eventType === 'VIEW_CHANGE'
                                ? 'Buka Menu'
                                : entry.eventType === 'ADMIN_LOGIN'
                                  ? 'Login Admin'
                                  : entry.eventType === 'ROLE_LOGIN'
                                    ? 'Login Mitra'
                                    : entry.eventType === 'ADMIN_LOGIN_FAILED'
                                      ? 'Admin Gagal'
                                      : entry.eventType === 'ROLE_LOGIN_FAILED'
                                        ? 'Mitra Gagal'
                                        : 'Kirim Kemitraan';

                          const eventColor =
                            entry.eventType === 'ADMIN_LOGIN_FAILED' ||
                            entry.eventType === 'ROLE_LOGIN_FAILED'
                              ? 'text-red-700 bg-red-50 border-red-200'
                              : entry.eventType === 'ADMIN_LOGIN' ||
                                  entry.eventType === 'ROLE_LOGIN' ||
                                  entry.eventType === 'PARTNERSHIP_SUBMIT'
                                ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                                : 'text-navy-900 bg-slate-100 border-slate-200';

                          return (
                            <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="px-3.5 py-2.5 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                                {new Date(entry.timestamp).toLocaleString('id-ID')}
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${eventColor}`}
                                >
                                  {eventLabel}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 font-medium text-navy-900 whitespace-nowrap">
                                {entry.portalView}
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <div className="font-semibold text-navy-900">{entry.actorRole}</div>
                                <div className="text-[11px] text-slate-500">{entry.actorLabel}</div>
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap tabular-nums">
                                {entry.ipAddress}
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <div className="text-slate-800 font-medium">{entry.deviceType}</div>
                                <div className="text-[11px] text-slate-500">{entry.browserSummary}</div>
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-700">{entry.detail}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PreviewKpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-4 rounded-xl bg-white border border-slate-200">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="font-display text-base sm:text-lg font-bold text-navy-900 tabular-nums mt-0.5">
        {value}
      </p>
    </div>
  );
}

function NumberField({
  label,
  value,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  step?: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</span>
      <input
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed) && parsed >= 0) {
            onChange(parsed);
          }
        }}
        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
    </label>
  );
}

function TextField({
  label,
  value,
  onChange,
  readOnly = false,
  helperText,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  readOnly?: boolean;
  helperText?: string;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</span>
      <input
        type="text"
        value={value}
        readOnly={readOnly}
        disabled={readOnly}
        onChange={(e) => {
          if (!readOnly) onChange(e.target.value);
        }}
        className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none ${
          readOnly
            ? 'border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed'
            : 'border-slate-300 text-navy-900 focus:ring-2 focus:ring-emerald-500'
        }`}
      />
      {helperText && <span className="block text-[11px] text-slate-500 mt-1">{helperText}</span>}
    </label>
  );
}

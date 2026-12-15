import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  FileText,
  FolderOpen,
  History,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Recycle,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEFAULT_MILESTONE_WORKSPACE } from '../data/defaultMilestoneData';
import type {
  LegalAuthStatus,
  LegalRole,
  MilestoneAuditEntry,
  MilestoneTaskItem,
  MilestoneTaskStatus,
  ProjectConfig,
  ProjectMilestoneItem,
  ProjectMilestoneWorkspaceData,
} from '../types/project';
import { formatIDRExact, formatIDRMiliar, formatNumberID } from '../utils/financialEngine';
import { computeMilestoneProgressPercent, computeProjectPerformance } from '../utils/milestoneMetrics';
import { MilestoneDocumentsAndReportsTab } from './milestone/MilestoneDocumentsAndReportsTab';
import { MilestoneFinancialTab } from './milestone/MilestoneFinancialTab';
import { MilestoneGanttTab } from './milestone/MilestoneGanttTab';

interface ProjectMilestoneViewProps {
  config: ProjectConfig;
  adminToken: string | null;
  legalToken: string | null;
  onLegalTokenChange: (token: string | null) => void;
  onBackToPortal: () => void;
}

type MilestoneModuleTab =
  | 'overview_implementation'
  | 'financial'
  | 'gantt'
  | 'documents'
  | 'bumd'
  | 'reports'
  | 'access_audit';

export function ProjectMilestoneView({
  config,
  adminToken,
  legalToken,
  onLegalTokenChange,
  onBackToPortal,
}: ProjectMilestoneViewProps) {
  const effectiveToken = legalToken || adminToken;

  const [workspace, setWorkspace] = useState<ProjectMilestoneWorkspaceData>(
    DEFAULT_MILESTONE_WORKSPACE
  );
  const [auditLogs, setAuditLogs] = useState<MilestoneAuditEntry[]>([]);
  const [authStatus, setAuthStatus] = useState<LegalAuthStatus>({
    authenticated: false,
    role: null,
    actorLabel: '',
    roleConfigStatus: {
      Admin: 'unconfigured',
      BUMD: 'unconfigured',
      Investor: 'unconfigured',
      Developer: 'unconfigured',
    },
  });

  const [activeTab, setActiveTab] = useState<MilestoneModuleTab>('overview_implementation');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>(
    DEFAULT_MILESTONE_WORKSPACE.milestones[0].id
  );
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Login modal state
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginRole, setLoginRole] = useState<LegalRole>('Developer');
  const [loginActorLabel, setLoginActorLabel] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [confirmAdminPin, setConfirmAdminPin] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Admin overview editor
  const [projectStatusDraft, setProjectStatusDraft] = useState(workspace.projectStatus);
  const [kickoffDraft, setKickoffDraft] = useState(workspace.kickoffReferenceDate);
  const [savingOverview, setSavingOverview] = useState(false);

  // Deliverable edit state for selected milestone
  const [editingTasks, setEditingTasks] = useState<MilestoneTaskItem[] | null>(null);
  const [milestoneStatusDraft, setMilestoneStatusDraft] =
    useState<MilestoneTaskStatus>('Belum Dimulai');
  const [milestoneDelayedDraft, setMilestoneDelayedDraft] = useState(false);
  const [milestoneDelayDaysDraft, setMilestoneDelayDaysDraft] = useState(0);
  const [milestoneDelayReasonDraft, setMilestoneDelayReasonDraft] = useState('');
  const [savingTasks, setSavingTasks] = useState(false);

  // Admin User Management & PIN state
  const [newUserName, setNewUserName] = useState('');
  const [newUserOrg, setNewUserOrg] = useState('');
  const [newUserRole, setNewUserRole] = useState<LegalRole>('Investor');
  const [newUserPosition, setNewUserPosition] = useState('');
  const [pinTargetRole, setPinTargetRole] = useState<'Developer' | 'Investor' | 'BUMD'>('Developer');
  const [pinNewValue, setPinNewValue] = useState('');
  const [savingUserOrPin, setSavingUserOrPin] = useState(false);

  const loadWorkspaceAndAuth = useCallback(async () => {
    setLoading(true);
    try {
      const headers: HeadersInit = effectiveToken
        ? { Authorization: `Bearer ${effectiveToken}` }
        : {};
      const [wsRes, authRes] = await Promise.all([
        fetch('/api/milestone/workspace', { headers }),
        fetch('/api/legal/auth/status', { headers }),
      ]);
      if (wsRes.ok) {
        const wsData = (await wsRes.json()) as ProjectMilestoneWorkspaceData;
        setWorkspace(wsData);
        setProjectStatusDraft(wsData.projectStatus);
        setKickoffDraft(wsData.kickoffReferenceDate);
      }
      if (authRes.ok) {
        const authData = (await authRes.json()) as LegalAuthStatus;
        setAuthStatus(authData);
      }
      if (effectiveToken) {
        const auditRes = await fetch('/api/milestone/audit-log', { headers });
        if (auditRes.ok) {
          setAuditLogs((await auditRes.json()) as MilestoneAuditEntry[]);
        }
      } else {
        setAuditLogs([]);
      }
    } catch {
      // Keep default fallback if unreachable
    } finally {
      setLoading(false);
    }
  }, [effectiveToken]);

  useEffect(() => {
    void loadWorkspaceAndAuth();
  }, [loadWorkspaceAndAuth]);

  const activeRole: LegalRole | null = authStatus.authenticated ? authStatus.role : null;
  const perf = useMemo(() => computeProjectPerformance(workspace), [workspace]);

  const selectedMilestone: ProjectMilestoneItem = useMemo(
    () =>
      workspace.milestones.find((m) => m.id === selectedMilestoneId) ??
      workspace.milestones[0],
    [workspace.milestones, selectedMilestoneId]
  );

  useEffect(() => {
    setEditingTasks(null);
    setMilestoneStatusDraft(selectedMilestone.status);
    setMilestoneDelayedDraft(selectedMilestone.isDelayed);
    setMilestoneDelayDaysDraft(selectedMilestone.delayDays);
    setMilestoneDelayReasonDraft(selectedMilestone.delayReason);
  }, [selectedMilestone]);

  const trackChartData = useMemo(
    () => [
      { bidang: 'Teknis', progres: perf.technicalProgressPercent },
      { bidang: 'Legal', progres: perf.legalProgressPercent },
      { bidang: 'Pendanaan', progres: perf.fundingProgressPercent },
      { bidang: 'Pengadaan', progres: perf.procurementProgressPercent },
      { bidang: 'Konstruksi', progres: perf.constructionProgressPercent },
    ],
    [perf]
  );

  const financialChartData = useMemo(
    () =>
      workspace.milestones.map((m) => ({
        kode: m.code,
        anggaranM: Number((m.approvedBudget / 1_000_000_000).toFixed(2)),
        realisasiM: Number((m.realizedDisbursement / 1_000_000_000).toFixed(2)),
        sisaM: Number(((m.approvedBudget - m.realizedDisbursement) / 1_000_000_000).toFixed(2)),
      })),
    [workspace.milestones]
  );

  const handleWorkspaceUpdated = (updated: ProjectMilestoneWorkspaceData) => {
    setWorkspace(updated);
    setStatusMsg('Perubahan tersimpan ke database proyek dan dicatat pada riwayat audit.');
    if (effectiveToken) {
      fetch('/api/milestone/audit-log', {
        headers: { Authorization: `Bearer ${effectiveToken}` },
      })
        .then((r) => (r.ok ? r.json() : []))
        .then((logs) => {
          if (Array.isArray(logs)) setAuditLogs(logs);
        })
        .catch(() => {});
    }
  };

  const isFirstRunAdminSetup =
    loginRole === 'Admin' && authStatus.roleConfigStatus.Admin === 'unconfigured';

  const handleRoleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      if (isFirstRunAdminSetup) {
        const res = await fetch('/api/admin/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: loginPin, confirmPin: confirmAdminPin }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menetapkan PIN Admin.');
        onLegalTokenChange(data.token);
      } else {
        const res = await fetch('/api/legal/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: loginRole,
            pin: loginPin,
            actorLabel: loginActorLabel || loginRole,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Kode akses / PIN tidak valid.');
        onLegalTokenChange(data.token);
      }
      setLoginPin('');
      setConfirmAdminPin('');
      setShowLoginModal(false);
      setStatusMsg(`Berhasil masuk dengan hak akses ${loginRole}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (effectiveToken) {
      await fetch('/api/legal/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${effectiveToken}` },
      }).catch(() => {});
    }
    onLegalTokenChange(null);
    setStatusMsg('Sesi akses dikunci.');
  };

  const handleSaveOverview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveToken) return;
    setSavingOverview(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/milestone/overview', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${effectiveToken}`,
        },
        body: JSON.stringify({
          projectStatus: projectStatusDraft,
          kickoffReferenceDate: kickoffDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status proyek.');
      handleWorkspaceUpdated(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan overview.');
    } finally {
      setSavingOverview(false);
    }
  };

  const handleSaveTasks = async () => {
    if (!effectiveToken) return;
    setSavingTasks(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/milestone/tasks/${selectedMilestone.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${effectiveToken}`,
        },
        body: JSON.stringify({
          status: milestoneStatusDraft,
          tasks: editingTasks ?? selectedMilestone.tasks,
          isDelayed: milestoneDelayedDraft,
          delayDays: milestoneDelayDaysDraft,
          delayReason: milestoneDelayReasonDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan progres deliverable.');
      handleWorkspaceUpdated(data);
      setEditingTasks(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan progres.');
    } finally {
      setSavingTasks(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveToken) return;
    setSavingUserOrPin(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/milestone/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${effectiveToken}`,
        },
        body: JSON.stringify({
          fullName: newUserName,
          organization: newUserOrg,
          role: newUserRole,
          positionTitle: newUserPosition,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah pengguna.');
      handleWorkspaceUpdated(data);
      setNewUserName('');
      setNewUserOrg('');
      setNewUserPosition('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah pengguna.');
    } finally {
      setSavingUserOrPin(false);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!effectiveToken) return;
    try {
      const res = await fetch(`/api/milestone/users/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${effectiveToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus pengguna.');
      handleWorkspaceUpdated(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus pengguna.');
    }
  };

  const handleSetRolePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveToken) return;
    setSavingUserOrPin(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/legal/auth/set-role-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${effectiveToken}`,
        },
        body: JSON.stringify({ targetRole: pinTargetRole, pin: pinNewValue }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menetapkan kode akses peran.');
      setPinNewValue('');
      setStatusMsg(`Kode akses untuk peran ${pinTargetRole} berhasil diperbarui.`);
      void loadWorkspaceAndAuth();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan PIN peran.');
    } finally {
      setSavingUserOrPin(false);
    }
  };

  const canEditProgress =
    (activeRole === 'Admin' || activeRole === 'Developer') && Boolean(effectiveToken);

  return (
    <div className="bg-slate-50 min-h-screen pb-16">
      {/* Corporate Navy Hero Header & 1. Project Overview */}
      <section className="bg-[#0B192C] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <button
                type="button"
                onClick={onBackToPortal}
                className="no-print inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 hover:text-emerald-200 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Portal Utama
              </button>
              <p className="text-xs font-semibold text-[#D4AF37]">
                {config.company.companyName} <span aria-hidden="true">·</span> Pengawasan Implementasi &amp; Investasi
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                PROJECT IMPLEMENTATION &amp; FINANCIAL MILESTONE
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
                {workspace.estimationNotice}
              </p>
            </div>

            {/* Role Auth Status Card */}
            <div className="no-print rounded-xl bg-[#06101E] border border-white/15 p-4 flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0">
              {activeRole ? (
                <>
                  <div className="text-left lg:text-right">
                    <p className="text-[11px] text-emerald-300 font-semibold">
                      Sesi Aktif: {activeRole}
                    </p>
                    <p className="text-xs text-slate-200 font-medium">
                      {authStatus.actorLabel || activeRole}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLoginModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#D4AF37]" />
                      Ganti Peran
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-slate-200 hover:bg-white/20 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Kunci
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-left lg:text-right">
                    <p className="text-[11px] text-[#D4AF37] font-semibold flex items-center gap-1 lg:justify-end">
                      <Lock className="h-3.5 w-3.5" />
                      Mode Pratinjau Publik (Read-Only)
                    </p>
                    <p className="text-xs text-slate-300">
                      Masuk sebagai Admin, Developer, Investor, atau BUMD untuk aksi penuh.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLoginModal(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Masuk Sesuai Peran
                  </button>
                </>
              )}
            </div>
          </div>

          {/* 1. PROJECT OVERVIEW GRID */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
            <OverviewCell label="Nama Proyek" value="Waste to Energy 300 TPD" />
            <OverviewCell label="Developer" value={config.company.companyName} />
            <OverviewCell
              label="Kapasitas & Hari Operasi"
              value={`${formatNumberID(config.operations.capacityTpd, 0)} TPD · ${formatNumberID(config.operations.operatingDays, 0)} hari/thn`}
            />
            <OverviewCell
              label="Estimasi Implementasi"
              value="24 Bulan (Estimasi Awal)"
              accent="gold"
            />
            <OverviewCell label="Struktur SPV" value={workspace.spvStructureSummary} />
            <OverviewCell label="Kebijakan Dividen" value={workspace.dividendPolicySummary} />
            <OverviewCell label="Status Proyek" value={workspace.projectStatus} accent="emerald" />
            <OverviewCell
              label="Pembaruan Terakhir"
              value={new Date(workspace.updatedAt).toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            />
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {loading && (
          <div className="px-4 py-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-600">
            Memuat data Project Milestone dari server...
          </div>
        )}

        {statusMsg && (
          <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg(null)} className="font-bold px-2 cursor-pointer">
              ×
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="font-bold px-2 cursor-pointer">
              ×
            </button>
          </div>
        )}

        {/* Module Navigation Tabs */}
        <div className="no-print flex items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'overview_implementation', label: 'Dashboard & 7 Milestone', icon: BarChart3 },
              { id: 'financial', label: 'Financial Milestone', icon: DollarSign },
              { id: 'gantt', label: 'Gantt Chart (24 Bln)', icon: CalendarRange },
              { id: 'documents', label: 'Document Milestone (14)', icon: FolderOpen },
              { id: 'bumd', label: 'BUMD & Pasokan Sampah', icon: Recycle },
              { id: 'reports', label: 'Reporting Center (7)', icon: FileText },
              { id: 'access_audit', label: 'Akses & Audit Log', icon: Users },
            ] as { id: MilestoneModuleTab; label: string; icon: typeof BarChart3 }[]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-navy-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-navy-900'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: PERFORMANCE DASHBOARD + 7 IMPLEMENTATION MILESTONES + RESPONSIBILITY MATRIX */}
        {activeTab === 'overview_implementation' && (
          <div className="space-y-8">
            {/* Admin Project Status Editor */}
            {activeRole === 'Admin' && (
              <form
                onSubmit={handleSaveOverview}
                className="no-print rounded-xl bg-white border border-slate-200 p-4 flex flex-wrap items-end gap-3 text-xs"
              >
                <label className="block min-w-[240px] flex-1">
                  <span className="font-semibold text-slate-700 block mb-1">
                    Status Proyek Terkini (Admin)
                  </span>
                  <select
                    value={projectStatusDraft}
                    onChange={(e) =>
                      setProjectStatusDraft(
                        e.target.value as ProjectMilestoneWorkspaceData['projectStatus']
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Persiapan & Uji Tuntas Awal">Persiapan &amp; Uji Tuntas Awal</option>
                    <option value="Negosiasi & Kesepakatan Hukum">Negosiasi &amp; Kesepakatan Hukum</option>
                    <option value="Perizinan & Financial Close">Perizinan &amp; Financial Close</option>
                    <option value="Konstruksi & Instalasi">Konstruksi &amp; Instalasi</option>
                    <option value="Commissioning">Commissioning</option>
                    <option value="Commercial Operation Date (COD)">Commercial Operation Date (COD)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Referensi Tanggal Kickoff</span>
                  <input
                    type="date"
                    value={kickoffDraft}
                    onChange={(e) => setKickoffDraft(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <button
                  type="submit"
                  disabled={savingOverview}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 cursor-pointer"
                >
                  {savingOverview ? 'Menyimpan...' : 'Perbarui Status Proyek'}
                </button>
              </form>
            )}

            {/* 6. PROJECT PERFORMANCE DASHBOARD */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    6. Project Performance Dashboard <span aria-hidden="true">·</span> Dihitung dari Data Aktual Terverifikasi
                  </p>
                  <h2 className="font-display text-xl font-bold text-navy-900">
                    Indikator Kinerja Progres &amp; Realisasi Anggaran
                  </h2>
                </div>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  Milestone Selesai: {perf.completedMilestonesCount}/7 · Tertunda: {perf.delayedMilestonesCount}
                </p>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <PerfKpiCard label="Total Progres Proyek" value={`${perf.totalProjectProgressPercent}%`} highlight="emerald" />
                <PerfKpiCard label="Progres Teknis" value={`${perf.technicalProgressPercent}%`} />
                <PerfKpiCard label="Progres Legal" value={`${perf.legalProgressPercent}%`} />
                <PerfKpiCard label="Progres Pendanaan" value={`${perf.fundingProgressPercent}%`} />
                <PerfKpiCard label="Progres Pengadaan" value={`${perf.procurementProgressPercent}%`} />
                <PerfKpiCard label="Progres Konstruksi" value={`${perf.constructionProgressPercent}%`} />
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <PerfKpiCard label="Total Anggaran Disetujui" value={formatIDRMiliar(perf.totalApprovedBudget)} />
                <PerfKpiCard label="Total Realisasi Dana" value={formatIDRMiliar(perf.totalRealizedDisbursement)} highlight="emerald" />
                <PerfKpiCard label="Sisa Anggaran" value={formatIDRMiliar(perf.totalRemainingBudget)} />
                <PerfKpiCard
                  label="Milestone Selesai"
                  value={`${perf.completedMilestonesCount} / 7`}
                  highlight="gold"
                />
                <PerfKpiCard
                  label="Milestone Tertunda"
                  value={String(perf.delayedMilestonesCount)}
                  highlight={perf.delayedMilestonesCount > 0 ? 'red' : undefined}
                />
              </div>

              {/* Recharts Visualizations */}
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="rounded-xl bg-white border border-slate-200 p-5">
                  <h3 className="font-display text-sm font-bold text-navy-900 mb-1">
                    Progres Implementasi per Bidang Kerja (%)
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Berdasarkan status dan persentase sub-pekerjaan aktual di seluruh 7 milestone.
                  </p>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={trackChartData} layout="vertical" margin={{ left: 16, right: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                        <YAxis dataKey="bidang" type="category" width={88} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(val) => `${Number(val ?? 0)}%`} />
                        <Bar dataKey="progres" name="Progres (%)" fill="#059669" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl bg-white border border-slate-200 p-5">
                  <h3 className="font-display text-sm font-bold text-navy-900 mb-1">
                    Anggaran Disetujui vs Realisasi Pencairan per Milestone (Miliar Rp)
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Nilai anggaran dan realisasi sepenuhnya mengikuti persetujuan finansial aktual.
                  </p>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={financialChartData} margin={{ left: 0, right: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="kode" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(val) => `Rp ${Number(val ?? 0)} M`} />
                        <Bar dataKey="anggaranM" name="Anggaran (Miliar Rp)" fill="#0B192C" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="realisasiM" name="Realisasi (Miliar Rp)" fill="#C59B27" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. PROJECT IMPLEMENTATION MILESTONE (INTERACTIVE 7-STAGE TIMELINE) */}
            <section className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700">
                  2. Project Implementation Milestone <span aria-hidden="true">·</span> Timeline Interaktif 7 Tahapan (Bulan 1–24)
                </p>
                <h2 className="font-display text-xl font-bold text-navy-900">
                  Tahapan Implementasi &amp; Deliverable Proyek WTE 300 TPD
                </h2>
              </div>

              {/* 7-Milestone Interactive Selector Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
                {workspace.milestones.map((ms) => {
                  const pct = computeMilestoneProgressPercent(ms);
                  const active = ms.id === selectedMilestone.id;
                  return (
                    <button
                      key={ms.id}
                      type="button"
                      onClick={() => setSelectedMilestoneId(ms.id)}
                      className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-navy-900 text-white border-navy-900'
                          : 'bg-white text-navy-900 border-slate-200 hover:border-emerald-500'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className={active ? 'text-[#D4AF37] font-bold' : 'text-emerald-700 font-bold'}>
                          {ms.code}
                        </span>
                        <span className={active ? 'text-slate-300' : 'text-slate-500'}>
                          Bln {ms.targetStartMonth}–{ms.targetEndMonth}
                        </span>
                      </div>
                      <p className="text-xs font-bold leading-snug mt-1.5 line-clamp-2">
                        {ms.title.replace(/^MILESTONE \d+ – /, '')}
                      </p>
                      <div className="mt-3 space-y-1">
                        <div className="flex justify-between text-[11px] font-mono tabular-nums">
                          <span className={active ? 'text-slate-300' : 'text-slate-500'}>{ms.status}</span>
                          <span className="font-semibold">{pct}%</span>
                        </div>
                        <div className={`h-1.5 rounded-full overflow-hidden ${active ? 'bg-white/20' : 'bg-slate-200'}`}>
                          <div
                            className={`h-full ${ms.isDelayed ? 'bg-red-500' : 'bg-emerald-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Milestone Detail & Deliverables */}
              <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                      <span className="font-bold text-navy-900">{selectedMilestone.code}</span>
                      <span>·</span>
                      <span>Target Bulan {selectedMilestone.targetStartMonth}–{selectedMilestone.targetEndMonth}</span>
                      <span>·</span>
                      <span>{selectedMilestone.primaryTrack}</span>
                      <span>·</span>
                      <span className="font-semibold text-emerald-700">
                        Verifikasi: {selectedMilestone.verificationStatus}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-navy-900">
                      {selectedMilestone.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">{selectedMilestone.subtitle}</p>
                  </div>

                  {canEditProgress && (
                    <div className="flex items-center gap-2 shrink-0">
                      {editingTasks ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingTasks(null)}
                            className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={savingTasks}
                            onClick={handleSaveTasks}
                            className="px-4 py-2 rounded-lg bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                          >
                            {savingTasks ? 'Menyimpan...' : 'Simpan Progres Milestone'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEditingTasks(selectedMilestone.tasks.map((t) => ({ ...t })))}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 text-xs font-semibold text-white hover:bg-navy-800 cursor-pointer"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 text-emerald-400" />
                          Perbarui Progres ({activeRole})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {editingTasks && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid sm:grid-cols-4 gap-3 text-xs">
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">Status Milestone</span>
                      <select
                        value={milestoneStatusDraft}
                        onChange={(e) => setMilestoneStatusDraft(e.target.value as MilestoneTaskStatus)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="Belum Dimulai">Belum Dimulai</option>
                        <option value="Dalam Proses">Dalam Proses</option>
                        <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                        <option value="Selesai">Selesai (Wajib Bukti Terverifikasi)</option>
                        <option value="Tertunda">Tertunda</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 pt-5">
                      <input
                        type="checkbox"
                        checked={milestoneDelayedDraft}
                        onChange={(e) => setMilestoneDelayedDraft(e.target.checked)}
                      />
                      <span className="font-semibold text-red-700">Alami Keterlambatan</span>
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">Hari Keterlambatan</span>
                      <input
                        type="number"
                        min={0}
                        value={milestoneDelayDaysDraft}
                        onChange={(e) => setMilestoneDelayDaysDraft(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">Catatan Keterlambatan</span>
                      <input
                        type="text"
                        value={milestoneDelayReasonDraft}
                        onChange={(e) => setMilestoneDelayReasonDraft(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </label>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-y border-slate-200 text-slate-700">
                      <tr>
                        <th className="text-left px-3 py-2.5 font-semibold">Deliverable / Aktivitas</th>
                        <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Bidang</th>
                        <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Penanggung Jawab</th>
                        <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Status</th>
                        <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Progres %</th>
                        <th className="text-left px-3 py-2.5 font-semibold">Catatan Aktual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(editingTasks ?? selectedMilestone.tasks).map((task, idx) => (
                        <tr key={task.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-3 font-semibold text-navy-900">
                            {idx + 1}. {task.title}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-slate-600">{task.track}</td>
                          <td className="px-3 py-3 whitespace-nowrap text-slate-700">{task.picParty}</td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {editingTasks ? (
                              <select
                                value={task.status}
                                onChange={(e) => {
                                  const next = [...editingTasks];
                                  next[idx] = { ...task, status: e.target.value as MilestoneTaskStatus };
                                  setEditingTasks(next);
                                }}
                                className="px-2 py-1 rounded border border-slate-300 bg-white"
                              >
                                <option value="Belum Dimulai">Belum Dimulai</option>
                                <option value="Dalam Proses">Dalam Proses</option>
                                <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                                <option value="Selesai">Selesai</option>
                                <option value="Tertunda">Tertunda</option>
                              </select>
                            ) : (
                              <span
                                className={`font-semibold ${
                                  task.status === 'Selesai'
                                    ? 'text-emerald-700'
                                    : task.status === 'Tertunda'
                                      ? 'text-red-700'
                                      : task.status === 'Dalam Proses' || task.status === 'Menunggu Verifikasi'
                                        ? 'text-amber-700'
                                        : 'text-slate-500'
                                }`}
                              >
                                {task.status}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {editingTasks ? (
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={task.progressPercent}
                                onChange={(e) => {
                                  const next = [...editingTasks];
                                  next[idx] = { ...task, progressPercent: Number(e.target.value) };
                                  setEditingTasks(next);
                                }}
                                className="w-16 px-2 py-1 rounded border border-slate-300 text-right"
                              />
                            ) : (
                              `${task.progressPercent}%`
                            )}
                          </td>
                          <td className="px-3 py-3 text-slate-600">
                            {editingTasks ? (
                              <input
                                type="text"
                                value={task.notes}
                                onChange={(e) => {
                                  const next = [...editingTasks];
                                  next[idx] = { ...task, notes: e.target.value };
                                  setEditingTasks(next);
                                }}
                                className="w-full min-w-[200px] px-2 py-1 rounded border border-slate-300"
                              />
                            ) : (
                              task.notes
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Quick Cross-Summary for Selected Milestone */}
                <div className="pt-2 grid sm:grid-cols-3 gap-3 text-xs border-t border-slate-200">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500">Anggaran Disetujui &amp; Realisasi</p>
                    <p className="font-mono font-bold text-navy-900 mt-0.5">
                      {formatIDRExact(selectedMilestone.approvedBudget)} · Realisasi:{' '}
                      {formatIDRExact(selectedMilestone.realizedDisbursement)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500">Bukti Pekerjaan Milestone</p>
                    <p className="font-semibold text-navy-900 mt-0.5 truncate">
                      {selectedMilestone.workEvidenceFileName || 'Belum ada bukti pekerjaan diunggah'}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500">Persetujuan Pencairan</p>
                    <p className="font-semibold text-navy-900 mt-0.5">
                      {selectedMilestone.paymentApprovalStatus}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* 7. PEMBAGIAN TANGGUNG JAWAB */}
            <section className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700">
                  7. Tata Kelola Para Pihak <span aria-hidden="true">·</span> Matriks Tanggung Jawab Proyek
                </p>
                <h2 className="font-display text-xl font-bold text-navy-900">
                  Pembagian Tanggung Jawab Developer, Investor, BUMD/Pemda &amp; Vendor/EPC
                </h2>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {workspace.responsibilities.map((party) => (
                  <div
                    key={party.id}
                    className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div>
                        <p className="text-[11px] font-semibold text-emerald-700">{party.roleLabel}</p>
                        <h3 className="font-display text-base font-bold text-navy-900 mt-0.5">
                          {party.partyName}
                        </h3>
                      </div>
                      <ul className="space-y-2 text-xs text-slate-700">
                        {party.responsibilities.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 font-mono">
                      Terkait:{' '}
                      {party.linkedMilestoneIds
                        .map((id) => workspace.milestones.find((m) => m.id === id)?.code || id)
                        .join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: FINANCIAL MILESTONE */}
        {activeTab === 'financial' && (
          <MilestoneFinancialTab
            workspace={workspace}
            activeRole={activeRole}
            authToken={effectiveToken}
            onWorkspaceUpdated={handleWorkspaceUpdated}
          />
        )}

        {/* TAB 3: GANTT CHART */}
        {activeTab === 'gantt' && (
          <MilestoneGanttTab
            config={config}
            workspace={workspace}
            activeRole={activeRole}
            authToken={effectiveToken}
            onWorkspaceUpdated={handleWorkspaceUpdated}
          />
        )}

        {/* TAB 4: DOCUMENT MILESTONE */}
        {activeTab === 'documents' && (
          <MilestoneDocumentsAndReportsTab
            mode="documents"
            config={config}
            workspace={workspace}
            auditLogs={auditLogs}
            activeRole={activeRole}
            authToken={effectiveToken}
            onWorkspaceUpdated={handleWorkspaceUpdated}
          />
        )}

        {/* TAB 5: BUMD WASTE SUPPLY & SERVICE */}
        {activeTab === 'bumd' && (
          <MilestoneDocumentsAndReportsTab
            mode="bumd"
            config={config}
            workspace={workspace}
            auditLogs={auditLogs}
            activeRole={activeRole}
            authToken={effectiveToken}
            onWorkspaceUpdated={handleWorkspaceUpdated}
          />
        )}

        {/* TAB 6: REPORTING CENTER */}
        {activeTab === 'reports' && (
          <MilestoneDocumentsAndReportsTab
            mode="reports"
            config={config}
            workspace={workspace}
            auditLogs={auditLogs}
            activeRole={activeRole}
            authToken={effectiveToken}
            onWorkspaceUpdated={handleWorkspaceUpdated}
          />
        )}

        {/* TAB 7: USER ACCESS & AUDIT LOG */}
        {activeTab === 'access_audit' && (
          <div className="space-y-6">
            {/* 4 Role Access Matrix */}
            <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  8. User Access &amp; Approval Control
                </p>
                <h3 className="font-display text-xl font-bold text-navy-900">
                  Empat Level Hak Akses Modul Project Milestone
                </h3>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <RoleSpecCard
                  role="ADMIN"
                  status={authStatus.roleConfigStatus.Admin}
                  capabilities={[
                    'Mengelola seluruh data proyek.',
                    'Mengubah jadwal Gantt Chart.',
                    'Mengunggah & menyetujui dokumen.',
                    'Memperbarui anggaran & verifikasi.',
                    'Mengelola pengguna & kode akses.',
                  ]}
                />
                <RoleSpecCard
                  role="DEVELOPER"
                  status={authStatus.roleConfigStatus.Developer}
                  capabilities={[
                    'Memperbarui progres proyek.',
                    'Mengunggah laporan & bukti kerja.',
                    'Mengajukan verifikasi milestone.',
                  ]}
                />
                <RoleSpecCard
                  role="INVESTOR"
                  status={authStatus.roleConfigStatus.Investor}
                  capabilities={[
                    'Melihat progres proyek & realisasi dana.',
                    'Memeriksa dokumen yang diizinkan.',
                    'Memberikan persetujuan pembayaran & dokumen.',
                  ]}
                />
                <RoleSpecCard
                  role="BUMD"
                  status={authStatus.roleConfigStatus.BUMD}
                  capabilities={[
                    'Melihat progres proyek.',
                    'Memeriksa kewajiban kerja sama.',
                    'Melihat & mencatat laporan pasokan sampah.',
                  ]}
                />
              </div>
            </div>

            {/* Admin-only User Registry & Role PIN Setup */}
            {activeRole === 'Admin' && (
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4 text-xs">
                  <h4 className="font-display text-base font-bold text-navy-900">
                    Kelola Daftar Pengguna Proyek (Admin)
                  </h4>
                  <form onSubmit={handleAddUser} className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      placeholder="Nama Lengkap Pejabat / Tim"
                      className="px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <input
                      type="text"
                      required
                      value={newUserOrg}
                      onChange={(e) => setNewUserOrg(e.target.value)}
                      placeholder="Instansi / Perusahaan"
                      className="px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <select
                      value={newUserRole}
                      onChange={(e) => setNewUserRole(e.target.value as LegalRole)}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="Developer">Developer</option>
                      <option value="Investor">Investor</option>
                      <option value="BUMD">BUMD</option>
                      <option value="Admin">Admin</option>
                    </select>
                    <input
                      type="text"
                      value={newUserPosition}
                      onChange={(e) => setNewUserPosition(e.target.value)}
                      placeholder="Jabatan"
                      className="px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <button
                      type="submit"
                      disabled={savingUserOrPin}
                      className="sm:col-span-2 py-2 rounded-lg bg-navy-900 text-white font-semibold hover:bg-navy-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Pengguna
                    </button>
                  </form>

                  <div className="divide-y divide-slate-200 border-t border-slate-200 pt-2">
                    {workspace.users.map((u) => (
                      <div key={u.id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-navy-900">
                            {u.fullName} <span className="text-emerald-700">({u.role})</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {u.organization} · {u.positionTitle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u.id)}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Hapus pengguna"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4 text-xs">
                  <h4 className="font-display text-base font-bold text-navy-900">
                    Tetapkan / Perbarui Kode Akses Peran (PIN Login)
                  </h4>
                  <p className="text-slate-600">
                    Kode akses berlaku terpadu untuk ruang Corporate Legal &amp; Project Milestone.
                  </p>
                  <form onSubmit={handleSetRolePin} className="space-y-3">
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">Peran Target</span>
                      <select
                        value={pinTargetRole}
                        onChange={(e) =>
                          setPinTargetRole(e.target.value as 'Developer' | 'Investor' | 'BUMD')
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="Developer">Developer</option>
                        <option value="Investor">Investor</option>
                        <option value="BUMD">BUMD</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">
                        PIN Baru (4–12 Digit Angka)
                      </span>
                      <input
                        type="password"
                        required
                        pattern="\d{4,12}"
                        value={pinNewValue}
                        onChange={(e) => setPinNewValue(e.target.value)}
                        placeholder="Masukkan 4–12 digit angka"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={savingUserOrPin}
                      className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 cursor-pointer"
                    >
                      Simpan Kode Akses {pinTargetRole}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* Audit Trail */}
            <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-navy-900" />
                  <h4 className="font-display text-base font-bold text-navy-900">
                    Riwayat Perubahan Data &amp; Persetujuan
                  </h4>
                </div>
                <span className="text-xs text-slate-500 font-mono">
                  {auditLogs.length} aktivitas tercatat
                </span>
              </div>

              {!effectiveToken ? (
                <p className="text-xs text-slate-500 py-4">
                  Masuk menggunakan peran proyek untuk melihat riwayat audit lengkap.
                </p>
              ) : auditLogs.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">Belum ada perubahan data tercatat.</p>
              ) : (
                <div className="overflow-x-auto max-h-[380px] cashflow-scrollbar">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-y border-slate-200 text-slate-700 sticky top-0">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">Waktu</th>
                        <th className="text-left px-3 py-2 font-semibold">Aktor &amp; Peran</th>
                        <th className="text-left px-3 py-2 font-semibold">Bagian</th>
                        <th className="text-left px-3 py-2 font-semibold">Objek</th>
                        <th className="text-left px-3 py-2 font-semibold">Detail Aktivitas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString('id-ID')}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap font-semibold text-navy-900">
                            {log.actorLabel} ({log.actorRole})
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-slate-600">{log.section}</td>
                          <td className="px-3 py-2 font-medium text-navy-900">{log.targetTitle}</td>
                          <td className="px-3 py-2 text-slate-700">{log.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Role Login Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <h4 className="font-display font-bold text-base">Akses Peran Project Milestone</h4>
              </div>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="text-xs px-2 py-1 rounded hover:bg-white/10 cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleRoleAuthSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-4 gap-1.5">
                {(['Admin', 'Developer', 'Investor', 'BUMD'] as LegalRole[]).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      setLoginRole(role);
                      setErrorMsg(null);
                    }}
                    className={`py-2 rounded-lg font-semibold border transition-colors cursor-pointer ${
                      loginRole === role
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>

              {loginRole !== 'Admin' && authStatus.roleConfigStatus[loginRole] === 'unconfigured' ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 leading-relaxed">
                  Kode akses peran <strong>{loginRole}</strong> belum diterbitkan. Silakan masuk sebagai{' '}
                  <strong>Admin</strong> terlebih dahulu lalu tetapkan kode akses peran pada tab{' '}
                  <strong>Akses &amp; Audit Log</strong>.
                </div>
              ) : (
                <>
                  {!isFirstRunAdminSetup && (
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">
                        Nama Pemeriksa / Instansi (Tercatat pada Audit Log)
                      </span>
                      <input
                        type="text"
                        required
                        value={loginActorLabel}
                        onChange={(e) => setLoginActorLabel(e.target.value)}
                        placeholder={`Contoh: Tim ${loginRole} Proyek WTE`}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </label>
                  )}

                  <label className="block">
                    <span className="font-semibold text-slate-700 block mb-1">
                      {isFirstRunAdminSetup
                        ? 'Buat PIN Admin Awal (4–12 Digit Angka)'
                        : `Masukkan PIN / Kode Akses ${loginRole}`}
                    </span>
                    <input
                      type="password"
                      required
                      value={loginPin}
                      onChange={(e) => setLoginPin(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </label>

                  {isFirstRunAdminSetup && (
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">Konfirmasi PIN Admin</span>
                      <input
                        type="password"
                        required
                        value={confirmAdminPin}
                        onChange={(e) => setConfirmAdminPin(e.target.value)}
                        placeholder="••••••"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                      />
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 cursor-pointer"
                  >
                    {authBusy
                      ? 'Memverifikasi...'
                      : isFirstRunAdminSetup
                        ? 'Aktifkan PIN Admin & Masuk'
                        : `Masuk Sebagai ${loginRole}`}
                  </button>
                </>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function OverviewCell({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: 'emerald' | 'gold';
}) {
  return (
    <div className="rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p
        className={`text-xs sm:text-sm font-semibold mt-0.5 ${
          accent === 'emerald'
            ? 'text-emerald-300'
            : accent === 'gold'
              ? 'text-[#D4AF37]'
              : 'text-white'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function PerfKpiCard({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: 'emerald' | 'gold' | 'red';
}) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 p-4">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p
        className={`font-mono text-lg font-bold tabular-nums mt-1 ${
          highlight === 'emerald'
            ? 'text-emerald-700'
            : highlight === 'gold'
              ? 'text-[#9A7410]'
              : highlight === 'red'
                ? 'text-red-700'
                : 'text-navy-900'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function RoleSpecCard({
  role,
  status,
  capabilities,
}: {
  role: string;
  status: 'env' | 'claimed' | 'unconfigured';
  capabilities: string[];
}) {
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-display font-bold text-sm text-navy-900">{role}</span>
        <span
          className={`text-[11px] font-semibold ${
            status === 'unconfigured' ? 'text-amber-700' : 'text-emerald-700'
          }`}
        >
          {status === 'unconfigured' ? 'Belum Dikonfigurasi' : 'Aktif'}
        </span>
      </div>
      <ul className="space-y-1.5 text-slate-700">
        {capabilities.map((c) => (
          <li key={c} className="flex items-start gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span>{c}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

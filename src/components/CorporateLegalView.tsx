import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileDown,
  FileText,
  KeyRound,
  Lock,
  RotateCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  LegalAuditLogEntry,
  LegalAuthStatus,
  LegalConfidentiality,
  LegalDocStatus,
  LegalDocumentCategory,
  LegalRole,
  ProjectConfig,
} from '../types/project';
import { exportLegalDueDiligencePDF } from '../utils/exporters';
import { PdfCanvasPreview } from './PdfCanvasPreview';

interface CorporateLegalViewProps {
  config: ProjectConfig;
  adminToken: string | null;
  legalToken: string | null;
  onLegalTokenChange: (token: string | null) => void;
  onBackToPortal: () => void;
}

const ALL_ROLES: LegalRole[] = ['Investor', 'BUMD', 'Developer', 'Admin'];
const LEGAL_STATUS_OPTIONS: LegalDocStatus[] = [
  'Belum Diunggah',
  'Draft',
  'Terverifikasi',
  'Kedaluwarsa',
];

export function CorporateLegalView({
  config,
  adminToken,
  legalToken,
  onLegalTokenChange,
  onBackToPortal,
}: CorporateLegalViewProps) {
  const activeToken = legalToken ?? adminToken;

  const [authStatus, setAuthStatus] = useState<LegalAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<LegalRole>('Investor');
  const [actorLabelInput, setActorLabelInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'documents' | 'audit' | 'access'>('documents');
  const [statusFilter, setStatusFilter] = useState<'Semua' | LegalDocStatus>('Semua');
  const [docs, setDocs] = useState<LegalDocumentCategory[]>([]);
  const [auditLogs, setAuditLogs] = useState<LegalAuditLogEntry[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Editing metadata/notes per document
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<LegalDocumentCategory>>({});
  const [savingMeta, setSavingMeta] = useState(false);

  // Upload modal state
  const [uploadTargetDoc, setUploadTargetDoc] = useState<LegalDocumentCategory | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDocNumber, setUploadDocNumber] = useState('');
  const [uploadAuthority, setUploadAuthority] = useState('');
  const [uploadIssueDate, setUploadIssueDate] = useState('');
  const [uploadExpiryDate, setUploadExpiryDate] = useState('');
  const [uploadStatus, setUploadStatus] = useState<'Draft' | 'Terverifikasi' | 'Kedaluwarsa'>('Draft');
  const [uploadNote, setUploadNote] = useState('');
  const [uploading, setUploading] = useState(false);

  // Preview modal state (blob URL fetched via Bearer auth)
  const [previewState, setPreviewState] = useState<{
    doc: LegalDocumentCategory;
    blobUrl: string;
    mimeType: string;
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [previewRotation, setPreviewRotation] = useState(0);

  // Role PIN management (Admin only)
  const [targetRoleForPin, setTargetRoleForPin] = useState<'Investor' | 'BUMD' | 'Developer'>('Investor');
  const [newRolePin, setNewRolePin] = useState('');
  const [savingRolePin, setSavingRolePin] = useState(false);

  const checkAuth = async (tokenOverride?: string | null) => {
    setAuthLoading(true);
    const tok = tokenOverride !== undefined ? tokenOverride : activeToken;
    try {
      const res = await fetch('/api/legal/auth/status', {
        headers: tok ? { Authorization: `Bearer ${tok}` } : undefined,
      });
      if (res.ok) {
        const data = (await res.json()) as LegalAuthStatus;
        setAuthStatus(data);
        if (!data.authenticated && legalToken) {
          onLegalTokenChange(null);
        }
      }
    } catch {
      setAuthStatus({
        authenticated: false,
        role: null,
        actorLabel: '',
        roleConfigStatus: {
          Admin: 'unconfigured',
          Investor: 'unconfigured',
          BUMD: 'unconfigured',
          Developer: 'unconfigured',
        },
      });
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legalToken, adminToken]);

  const fetchLegalData = async (tok: string) => {
    setLoadingDocs(true);
    try {
      const [docsRes, logsRes] = await Promise.all([
        fetch('/api/legal/documents', { headers: { Authorization: `Bearer ${tok}` } }),
        fetch('/api/legal/audit-log', { headers: { Authorization: `Bearer ${tok}` } }),
      ]);
      if (docsRes.status === 401) {
        onLegalTokenChange(null);
        return;
      }
      if (docsRes.ok) {
        setDocs((await docsRes.json()) as LegalDocumentCategory[]);
      }
      if (logsRes.ok) {
        setAuditLogs((await logsRes.json()) as LegalAuditLogEntry[]);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    if (authStatus?.authenticated && activeToken) {
      fetchLegalData(activeToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authStatus?.authenticated, activeToken]);

  useEffect(() => {
    return () => {
      if (previewState?.blobUrl) {
        URL.revokeObjectURL(previewState.blobUrl);
      }
    };
  }, [previewState]);

  const stats = useMemo(() => {
    const total = docs.length;
    const verified = docs.filter((d) => d.status === 'Terverifikasi').length;
    const draft = docs.filter((d) => d.status === 'Draft').length;
    const expired = docs.filter((d) => d.status === 'Kedaluwarsa').length;
    const missing = docs.filter((d) => d.status === 'Belum Diunggah').length;
    const completenessPercent = total > 0 ? Math.round((verified / total) * 100) : 0;
    const uploadCoveragePercent = total > 0 ? Math.round(((total - missing) / total) * 100) : 0;
    return {
      total,
      verified,
      draft,
      expired,
      missing,
      completenessPercent,
      uploadCoveragePercent,
    };
  }, [docs]);

  const visibleDocs = useMemo(() => {
    if (statusFilter === 'Semua') return docs;
    return docs.filter((d) => d.status === statusFilter);
  }, [docs, statusFilter]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/legal/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: selectedRole,
          pin: pinInput,
          actorLabel: actorLabelInput.trim() || `Pemeriksa ${selectedRole}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Kode akses tidak valid.');
      }
      setPinInput('');
      onLegalTokenChange(data.token as string);
      await checkAuth(data.token as string);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk ke Ruang Legal.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminFirstSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/legal/auth/setup-admin', {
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
      onLegalTokenChange(data.token as string);
      await checkAuth(data.token as string);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menetapkan PIN Admin.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (legalToken) {
      await fetch('/api/legal/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${legalToken}` },
      }).catch(() => {});
    }
    onLegalTokenChange(null);
    setDocs([]);
    setAuditLogs([]);
    setNotice(null);
    if (adminToken && !legalToken) {
      // User is using shared admin session; advise locking Admin Panel too or return to portal
      onBackToPortal();
      return;
    }
    setAuthStatus((prev) => (prev ? { ...prev, authenticated: false, role: null } : prev));
  };

  const openUploadModal = (doc: LegalDocumentCategory) => {
    setUploadTargetDoc(doc);
    setUploadFile(null);
    setUploadDocNumber(doc.documentNumber);
    setUploadAuthority(doc.issuingAuthority);
    setUploadIssueDate(doc.issueDate);
    setUploadExpiryDate(doc.expiryDate);
    setUploadStatus(doc.status === 'Belum Diunggah' ? 'Draft' : (doc.status as 'Draft' | 'Terverifikasi' | 'Kedaluwarsa'));
    setUploadNote(doc.legalReviewNote);
  };

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadTargetDoc || !uploadFile || !activeToken) return;
    if (uploadFile.size > 15 * 1024 * 1024) {
      setNotice({ type: 'err', text: 'Ukuran file maksimal 15 MB.' });
      return;
    }

    setUploading(true);
    setNotice(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Gagal membaca file.'));
        };
        reader.onerror = () => reject(new Error('Gagal membaca file.'));
        reader.readAsDataURL(uploadFile);
      });

      const res = await fetch(`/api/legal/documents/${encodeURIComponent(uploadTargetDoc.id)}/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          fileName: uploadFile.name,
          base64Data,
          documentNumber: uploadDocNumber,
          issuingAuthority: uploadAuthority,
          issueDate: uploadIssueDate,
          expiryDate: uploadExpiryDate,
          status: uploadStatus,
          legalReviewNote: uploadNote,
        }),
      });
      const data = await res.json().catch(() => ({
        error:
          res.status === 413
            ? 'Ukuran unggahan melebihi batas payload serverless Vercel (maks. ~3,2 MB per berkas).'
            : 'Gagal memproses respons server saat mengunggah dokumen.',
      }));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengunggah dokumen.');
      }

      setUploadTargetDoc(null);
      setNotice({
        type: 'ok',
        text: `Dokumen asli "${data.fileName}" berhasil diunggah ke brankas terproteksi dan dicatat pada Audit Log.`,
      });
      await fetchLegalData(activeToken);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunggah dokumen.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveMetadata = async (docId: string) => {
    if (!activeToken) return;
    setSavingMeta(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/legal/documents/${encodeURIComponent(docId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify(editDraft),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memperbarui catatan/metadata.');
      }
      setEditingDocId(null);
      setNotice({
        type: 'ok',
        text: `Catatan & metadata kategori "${data.categoryTitle}" berhasil diperbarui.`,
      });
      await fetchLegalData(activeToken);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memperbarui data.',
      });
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDeleteFile = async (doc: LegalDocumentCategory) => {
    if (!activeToken) return;
    setNotice(null);
    try {
      const res = await fetch(`/api/legal/documents/${encodeURIComponent(doc.id)}/file`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus berkas.');
      }
      setNotice({
        type: 'ok',
        text: `Berkas pada kategori "${doc.categoryTitle}" dihapus dan status dikembalikan ke Belum Diunggah.`,
      });
      await fetchLegalData(activeToken);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus berkas.',
      });
    }
  };

  const handlePreview = async (doc: LegalDocumentCategory) => {
    if (!activeToken) return;
    setPreviewLoadingId(doc.id);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/legal/documents/${encodeURIComponent(doc.id)}/file?mode=preview`,
        {
          headers: { Authorization: `Bearer ${activeToken}` },
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Gagal membuka pratinjau.' }));
        throw new Error(err.error || 'Gagal membuka pratinjau dokumen.');
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      setPreviewZoom(1);
      setPreviewRotation(0);
      setPreviewState((prev) => {
        if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
        return { doc, blobUrl, mimeType: blob.type || doc.mimeType };
      });
      await fetchLegalData(activeToken);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuka pratinjau dokumen.',
      });
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const handleDownload = async (doc: LegalDocumentCategory) => {
    if (!activeToken) return;
    setNotice(null);
    try {
      const res = await fetch(
        `/api/legal/documents/${encodeURIComponent(doc.id)}/file?mode=download`,
        {
          headers: { Authorization: `Bearer ${activeToken}` },
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Akses unduhan ditolak.' }));
        throw new Error(err.error || 'Gagal mengunduh dokumen.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.fileName || `${doc.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      await fetchLegalData(activeToken);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunduh dokumen.',
      });
    }
  };

  const handleExportDDReport = async () => {
    if (!authStatus?.role || !activeToken) return;
    exportLegalDueDiligencePDF(
      config,
      docs,
      auditLogs,
      authStatus.role,
      authStatus.actorLabel || authStatus.role
    );
    await fetch('/api/legal/audit-report-export', {
      method: 'POST',
      headers: { Authorization: `Bearer ${activeToken}` },
    }).catch(() => {});
    await fetchLegalData(activeToken);
  };

  const handleSetRolePin = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeToken) return;
    setSavingRolePin(true);
    setNotice(null);
    try {
      const res = await fetch('/api/legal/auth/set-role-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({ targetRole: targetRoleForPin, pin: newRolePin }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan kode akses peran.');
      }
      setNewRolePin('');
      setAuthStatus((prev) =>
        prev ? { ...prev, roleConfigStatus: data.roleConfigStatus } : prev
      );
      setNotice({
        type: 'ok',
        text: `Kode akses Data Room untuk peran ${targetRoleForPin} berhasil ditetapkan.`,
      });
      await fetchLegalData(activeToken);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menetapkan kode akses peran.',
      });
    } finally {
      setSavingRolePin(false);
    }
  };

  if (authLoading) {
    return (
      <div className="bg-slate-100 min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-3">
          <Lock className="h-7 w-7 text-navy-900 mx-auto" />
          <p className="text-sm font-semibold text-navy-900">
            Memverifikasi otorisasi Ruang Legal &amp; Due Diligence...
          </p>
        </div>
      </div>
    );
  }

  // PROTECTED DATA ROOM LOGIN / ACCESS GATE (NEVER EXPOSES SENSITIVE DOCS PUBLICLY)
  if (!authStatus?.authenticated || !authStatus.role) {
    const selectedConfigState = authStatus?.roleConfigStatus[selectedRole] ?? 'unconfigured';
    const isFirstRunAdminSetup = selectedRole === 'Admin' && selectedConfigState === 'unconfigured';

    return (
      <div className="bg-slate-100 min-h-screen py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 sm:p-8 bg-[#06101E] text-white">
              <button
                type="button"
                onClick={onBackToPortal}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-white mb-4 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Portal Utama
              </button>
              <p className="text-xs font-semibold text-emerald-300 mb-1">
                PRIVATE VIRTUAL DATA ROOM · {config.company.companyName}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                CORPORATE LEGAL &amp; DUE DILIGENCE
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                Ruang pemeriksaan legalitas perusahaan terenkripsi bagi BUMD, Investor, Perbankan,
                dan Developer. Dokumen sensitif tidak ditampilkan secara publik dan wajib diakses
                melalui autentikasi peran.
              </p>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {/* Role Selection */}
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-2.5">
                  Pilih Peran Akses Data Room
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ALL_ROLES.map((r) => {
                    const statusBadge = authStatus?.roleConfigStatus[r] ?? 'unconfigured';
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setSelectedRole(r);
                          setAuthError(null);
                        }}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          selectedRole === r
                            ? 'border-emerald-600 bg-emerald-50 text-navy-900'
                            : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <p className="font-display font-bold text-sm">{r}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {statusBadge === 'unconfigured' ? 'Belum diatur' : 'Aktif'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedRole !== 'Admin' && selectedConfigState === 'unconfigured' ? (
                <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-xs text-amber-950 leading-relaxed">
                  <p className="font-bold flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 text-amber-800" />
                    Kode Akses Peran {selectedRole} Belum Diterbitkan
                  </p>
                  <p>
                    Demi keamanan dokumen rahasia perusahaan, kode akses untuk peran{' '}
                    <strong>{selectedRole}</strong> harus diterbitkan terlebih dahulu oleh{' '}
                    <strong>Admin</strong> di tab Kontrol Akses (atau melalui environment server).
                    Silakan pilih peran <strong>Admin</strong> untuk masuk dan menerbitkan kode akses.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={isFirstRunAdminSetup ? handleAdminFirstSetup : handleLogin}
                  className="space-y-4"
                >
                  {isFirstRunAdminSetup && (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 leading-relaxed">
                      <strong>Setup Awal Brankas Legal (Admin):</strong> Tetapkan PIN Admin (4–12
                      digit angka) untuk mengaktifkan Data Room, mengunggah 6 kategori dokumen
                      asli, serta menerbitkan kode akses khusus untuk Investor, BUMD, dan Developer.
                    </div>
                  )}

                  {authError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                      {authError}
                    </div>
                  )}

                  {!isFirstRunAdminSetup && (
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Nama Pemeriksa / Instansi (Tercatat pada Watermark &amp; Audit Log)
                      </span>
                      <input
                        type="text"
                        required
                        value={actorLabelInput}
                        onChange={(e) => setActorLabelInput(e.target.value)}
                        placeholder={
                          selectedRole === 'Investor'
                            ? 'Contoh: Konsorsium Investor Infrastruktur'
                            : selectedRole === 'BUMD'
                              ? 'Contoh: Tim Hukum BUMD / Pemda'
                              : selectedRole === 'Developer'
                                ? 'Contoh: Tim Legal PT. Foresyndo'
                                : 'Administrator Sistem'
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </label>
                  )}

                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {isFirstRunAdminSetup
                        ? 'Buat PIN Admin Baru (4–12 digit angka)'
                        : `Kode Akses / PIN Peran ${selectedRole}`}
                    </span>
                    <div className="relative">
                      <input
                        type={showPin ? 'text' : 'password'}
                        inputMode="numeric"
                        required
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                        placeholder="Masukkan 4–12 digit kode akses"
                        className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-slate-300 font-mono text-sm tracking-widest text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPin((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-900 cursor-pointer"
                      >
                        {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </label>

                  {isFirstRunAdminSetup && (
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Konfirmasi PIN Admin Baru
                      </span>
                      <input
                        type={showPin ? 'text' : 'password'}
                        inputMode="numeric"
                        required
                        value={confirmPinInput}
                        onChange={(e) =>
                          setConfirmPinInput(e.target.value.replace(/[^\d]/g, '').slice(0, 12))
                        }
                        placeholder="Ulangi PIN Admin"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm tracking-widest text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {authSubmitting
                      ? 'Memverifikasi...'
                      : isFirstRunAdminSetup
                        ? 'Tetapkan PIN Admin & Buka Data Room'
                        : `Masuk Ruang Due Diligence (${selectedRole})`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentRole = authStatus.role;
  const canUploadOrManage = currentRole === 'Admin' || currentRole === 'Developer';

  return (
    <div className="bg-slate-100 min-h-screen">
      {/* Executive Data Room Header */}
      <div className="bg-[#06101E] text-white border-b border-white/10 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Portal Utama
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportDDReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                Buat Laporan Legal Due Diligence PDF
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-amber-200 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                Kunci Data Room
              </button>
            </div>
          </div>

          <p className="text-xs font-semibold text-emerald-300 mb-1.5">
            CORPORATE LEGAL DATA ROOM · PERAN AKTIF: {currentRole.toUpperCase()} ({authStatus.actorLabel})
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            CORPORATE LEGAL &amp; DUE DILIGENCE – {config.company.companyName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-3xl">
            {currentRole === 'Investor'
              ? 'Ruang Khusus Investor Due Diligence: Seluruh pratinjau dan unduhan dokumen dilindungi watermark identitas pemeriksa dan tercatat otomatis pada audit log.'
              : 'Ruang pemeriksaan keabsahan hukum perusahaan bagi BUMD, Investor, Perbankan, dan Developer proyek WTE 300 TPD.'}
          </p>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {notice && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center gap-2.5 ${
              notice.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
        )}

        {/* Authenticity & Zero Fictional IDs Policy Banner */}
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950 leading-relaxed">
            <strong>Kebijakan Keaslian Dokumen &amp; Watermark Rahasia:</strong> Sistem tidak
            menampilkan nomor akta, NIB, NPWP, atau identitas hukum fiktif. Seluruh metadata dan
            berkas berasal murni dari dokumen asli yang diunggah ke brankas terproteksi serta diberi
            watermark hak akses saat pratinjau maupun unduhan PDF.
          </div>
        </div>

        {/* Indikator Kelengkapan Legalitas Perusahaan */}
        <section className="p-6 rounded-2xl bg-white border border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-emerald-700">
                Indikator Kelengkapan Legalitas Perusahaan
              </p>
              <h2 className="font-display text-lg font-bold text-navy-900">
                Kesiapan Dokumen Due Diligence ({stats.total} Kategori Dapat Diakses Peran Anda)
              </h2>
            </div>
            <div className="text-left sm:text-right">
              <p className="font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
                {stats.completenessPercent}% Terverifikasi
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                Cakupan berkas terunggah: {stats.uploadCoveragePercent}% ({stats.total - stats.missing}/{stats.total})
              </p>
            </div>
          </div>

          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${stats.completenessPercent}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200">
              <p className="text-xs text-emerald-800 font-medium">Terverifikasi</p>
              <p className="font-display text-2xl font-extrabold text-navy-900 tabular-nums mt-0.5">
                {stats.verified}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-sky-50/50 border border-sky-200">
              <p className="text-xs text-sky-900 font-medium">Draft / Menunggu Verifikasi</p>
              <p className="font-display text-2xl font-extrabold text-navy-900 tabular-nums mt-0.5">
                {stats.draft}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-red-50/50 border border-red-200">
              <p className="text-xs text-red-800 font-medium">Kedaluwarsa</p>
              <p className="font-display text-2xl font-extrabold text-navy-900 tabular-nums mt-0.5">
                {stats.expired}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-600 font-medium">Belum Diunggah</p>
              <p className="font-display text-2xl font-extrabold text-navy-900 tabular-nums mt-0.5">
                {stats.missing}
              </p>
            </div>
          </div>
        </section>

        {/* Data Room Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                activeTab === 'documents'
                  ? 'bg-navy-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              Daftar Dokumen Legal ({docs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                activeTab === 'audit'
                  ? 'bg-navy-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Audit Log ({auditLogs.length})
            </button>
            {currentRole === 'Admin' && (
              <button
                type="button"
                onClick={() => setActiveTab('access')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeTab === 'access'
                    ? 'bg-navy-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Kontrol Akses Peran
              </button>
            )}
          </div>

          {activeTab === 'documents' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(['Semua', ...LEGAL_STATUS_OPTIONS] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    statusFilter === st
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* TAB 1: DOCUMENT CATEGORIES */}
        {activeTab === 'documents' && (
          <div className="space-y-4">
            {loadingDocs && (
              <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs text-slate-500 text-center">
                Memuat dokumen brankas legal...
              </div>
            )}

            {visibleDocs.map((doc) => {
              const isEditing = editingDocId === doc.id;
              const canDownload =
                currentRole === 'Admin' || doc.allowedDownloadRoles.includes(currentRole);
              const statusColor =
                doc.status === 'Terverifikasi'
                  ? 'text-emerald-700'
                  : doc.status === 'Kedaluwarsa'
                    ? 'text-red-700'
                    : doc.status === 'Draft'
                      ? 'text-sky-700'
                      : 'text-slate-500';

              return (
                <div
                  key={doc.id}
                  className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="font-mono font-bold text-navy-900">
                          Kategori {String(doc.orderNumber).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className={`font-bold ${statusColor}`}>{doc.status}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-amber-800 font-semibold">{doc.confidentiality}</span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-navy-900">
                        {doc.categoryTitle}
                      </h3>
                      <p className="text-xs text-slate-600">{doc.description}</p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canUploadOrManage && (
                        <button
                          type="button"
                          onClick={() => openUploadModal(doc)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          {doc.fileName ? 'Perbarui Dokumen' : 'Upload PDF / Dokumen'}
                        </button>
                      )}

                      {doc.fileName && (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePreview(doc)}
                            disabled={previewLoadingId === doc.id}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-navy-900 cursor-pointer disabled:opacity-60"
                          >
                            <Eye className="h-3.5 w-3.5 text-emerald-600" />
                            {previewLoadingId === doc.id ? 'Memuat...' : 'Preview Berwatermark'}
                          </button>

                          {canDownload ? (
                            <button
                              type="button"
                              onClick={() => handleDownload(doc)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </button>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500 px-2">
                              Pratinjau Saja (Unduhan Dibatasi)
                            </span>
                          )}
                        </>
                      )}

                      {currentRole === 'Admin' && doc.fileName && (
                        <button
                          type="button"
                          onClick={() => handleDeleteFile(doc)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Authentic Document Details Grid */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
                    <div>
                      <p className="text-slate-500">Nomor / Referensi Dokumen Asli</p>
                      <p className="font-mono font-semibold text-navy-900 mt-0.5">
                        {doc.documentNumber || (doc.fileName ? 'Mengacu pada berkas terunggah' : 'Belum Diunggah')}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Instansi / Pejabat Penerbit</p>
                      <p className="font-semibold text-slate-800 mt-0.5">
                        {doc.issuingAuthority || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Tanggal Penerbitan &amp; Masa Berlaku</p>
                      <p className="font-mono text-slate-800 mt-0.5 tabular-nums">
                        Terbit: {doc.issueDate || '-'} · Berlaku: {doc.expiryDate || 'Tetap / N/A'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Berkas Brankas &amp; Pemeriksa</p>
                      <p className="text-slate-800 mt-0.5 truncate">
                        {doc.fileName
                          ? `${doc.fileName} (${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB)`
                          : 'Belum ada file'}
                      </p>
                    </div>
                  </div>

                  {/* Legal Review Note & Metadata Editor */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-navy-900">
                        Catatan Pemeriksaan Legal &amp; Verifikasi
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingDocId(null);
                          } else {
                            setEditingDocId(doc.id);
                            setEditDraft({
                              status: doc.status,
                              documentNumber: doc.documentNumber,
                              issuingAuthority: doc.issuingAuthority,
                              issueDate: doc.issueDate,
                              expiryDate: doc.expiryDate,
                              legalReviewNote: doc.legalReviewNote,
                              confidentiality: doc.confidentiality,
                              allowedViewRoles: doc.allowedViewRoles,
                              allowedDownloadRoles: doc.allowedDownloadRoles,
                            });
                          }
                        }}
                        className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        {isEditing
                          ? 'Batal'
                          : canUploadOrManage
                            ? 'Edit Status, Masa Berlaku & Catatan'
                            : 'Tambah Catatan Due Diligence'}
                      </button>
                    </div>

                    {isEditing ? (
                      <div className="space-y-3">
                        {canUploadOrManage && (
                          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <label className="block">
                              <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Status Dokumen
                              </span>
                              <select
                                value={editDraft.status ?? doc.status}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    status: e.target.value as LegalDocStatus,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs font-semibold"
                              >
                                {LEGAL_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block">
                              <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                                No. Dokumen (Sesuai Asli)
                              </span>
                              <input
                                type="text"
                                value={editDraft.documentNumber ?? ''}
                                placeholder="Kosongkan jika belum ada"
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, documentNumber: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                              />
                            </label>
                            <label className="block">
                              <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Tanggal Penerbitan
                              </span>
                              <input
                                type="date"
                                value={editDraft.issueDate ?? ''}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, issueDate: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                              />
                            </label>
                            <label className="block">
                              <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Masa Berlaku (Opsional)
                              </span>
                              <input
                                type="date"
                                value={editDraft.expiryDate ?? ''}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, expiryDate: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                              />
                            </label>
                          </div>
                        )}

                        {currentRole === 'Admin' && (
                          <div className="grid sm:grid-cols-3 gap-3 p-3 rounded-lg bg-white border border-slate-200">
                            <label className="block">
                              <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Klasifikasi Kerahasiaan
                              </span>
                              <select
                                value={editDraft.confidentiality ?? doc.confidentiality}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    confidentiality: e.target.value as LegalConfidentiality,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                              >
                                <option value="Terbatas (Due Diligence)">
                                  Terbatas (Due Diligence)
                                </option>
                                <option value="Sangat Rahasia (Watermarked)">
                                  Sangat Rahasia (Watermarked)
                                </option>
                              </select>
                            </label>
                            <div>
                              <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Hak Lihat / Preview
                              </span>
                              <div className="flex flex-wrap gap-2 text-xs">
                                {(['BUMD', 'Investor', 'Developer'] as LegalRole[]).map((r) => {
                                  const checked = (editDraft.allowedViewRoles ?? doc.allowedViewRoles).includes(r);
                                  return (
                                    <label key={r} className="inline-flex items-center gap-1">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) => {
                                          const base = editDraft.allowedViewRoles ?? doc.allowedViewRoles;
                                          const next = e.target.checked
                                            ? Array.from(new Set<LegalRole>(['Admin', ...base, r]))
                                            : base.filter((x) => x !== r);
                                          setEditDraft({ ...editDraft, allowedViewRoles: next });
                                        }}
                                      />
                                      {r}
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                            <div>
                              <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Hak Download
                              </span>
                              <div className="flex flex-wrap gap-2 text-xs">
                                {(['BUMD', 'Investor', 'Developer'] as LegalRole[]).map((r) => {
                                  const checked = (editDraft.allowedDownloadRoles ?? doc.allowedDownloadRoles).includes(r);
                                  return (
                                    <label key={r} className="inline-flex items-center gap-1">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) => {
                                          const base = editDraft.allowedDownloadRoles ?? doc.allowedDownloadRoles;
                                          const next = e.target.checked
                                            ? Array.from(new Set<LegalRole>(['Admin', ...base, r]))
                                            : base.filter((x) => x !== r);
                                          setEditDraft({ ...editDraft, allowedDownloadRoles: next });
                                        }}
                                      />
                                      {r}
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}

                        <textarea
                          rows={2}
                          value={editDraft.legalReviewNote ?? ''}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, legalReviewNote: e.target.value })
                          }
                          placeholder="Tuliskan hasil verifikasi atau catatan pemeriksaan legal..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
                        />

                        <button
                          type="button"
                          disabled={savingMeta}
                          onClick={() => handleSaveMetadata(doc.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {savingMeta ? 'Menyimpan...' : 'Simpan Catatan & Metadata'}
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {doc.legalReviewNote || '-'}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: AUDIT LOG */}
        {activeTab === 'audit' && (
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Audit Log Aktivitas Dokumen Legalitas
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Setiap aktivitas masuk, unggahan, pratinjau berwatermark, unduhan, dan ekspor
                  laporan terekam otomatis secara kronologis.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-navy-900 text-white">
                  <tr>
                    <th className="text-left font-semibold px-4 py-3">Waktu</th>
                    <th className="text-left font-semibold px-4 py-3">Aktor &amp; Peran</th>
                    <th className="text-left font-semibold px-4 py-3">Aktivitas</th>
                    <th className="text-left font-semibold px-4 py-3">Kategori Dokumen</th>
                    <th className="text-left font-semibold px-4 py-3">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        Belum ada aktivitas audit tercatat.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                          {new Date(log.timestamp).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-3 font-semibold text-navy-900 whitespace-nowrap">
                          {log.actorLabel} ({log.actorRole})
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-emerald-700 whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{log.documentTitle}</td>
                        <td className="px-4 py-3 text-slate-600">{log.detail}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: ROLE ACCESS CONTROL (ADMIN ONLY) */}
        {activeTab === 'access' && currentRole === 'Admin' && (
          <div className="p-6 rounded-2xl bg-white border border-slate-200 space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-navy-900">
                Manajemen Kode Akses Data Room (Investor, BUMD, Developer)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Tetapkan atau perbarui PIN akses khusus untuk masing-masing pihak agar ruang
                pemeriksaan legalitas terlindungi sesuai hak aksesnya.
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              {(['Investor', 'BUMD', 'Developer'] as const).map((r) => {
                const st = authStatus.roleConfigStatus[r];
                return (
                  <div key={r} className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-sm text-navy-900">{r}</span>
                      <UserCheck
                        className={`h-4 w-4 ${
                          st === 'unconfigured' ? 'text-slate-400' : 'text-emerald-600'
                        }`}
                      />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {st === 'env'
                        ? 'Dikonfigurasi via Secrets server'
                        : st === 'claimed'
                          ? 'Kode akses aktif (terenkripsi di server)'
                          : 'Belum ditetapkan'}
                    </p>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSetRolePin} className="grid sm:grid-cols-3 gap-4 items-end">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Peran Target
                </span>
                <select
                  value={targetRoleForPin}
                  onChange={(e) =>
                    setTargetRoleForPin(e.target.value as 'Investor' | 'BUMD' | 'Developer')
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-navy-900"
                >
                  <option value="Investor">Investor (Ruang Khusus Due Diligence)</option>
                  <option value="BUMD">BUMD / Mitra Pemerintah Daerah</option>
                  <option value="Developer">Developer (PT Foresyndo)</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kode Akses Baru (4–12 digit angka)
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  value={newRolePin}
                  onChange={(e) => setNewRolePin(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                  placeholder="Masukkan 4–12 digit"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm text-navy-900"
                />
              </label>

              <button
                type="submit"
                disabled={savingRolePin}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {savingRolePin ? 'Menyimpan...' : 'Tetapkan Kode Akses'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* UPLOAD MODAL */}
      {uploadTargetDoc && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-xl w-full rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-[#0B192C] text-white flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-emerald-300">
                  Unggah Dokumen Asli ke Brankas Legal
                </p>
                <h3 className="font-display font-bold text-base">
                  {uploadTargetDoc.orderNumber}. {uploadTargetDoc.categoryTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUploadTargetDoc(null)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-6 space-y-4">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pilih Berkas Asli (PDF, PNG, JPG, atau DOCX · Maks 15 MB)
                </span>
                <input
                  type="file"
                  required
                  accept=".pdf,.png,.jpg,.jpeg,.docx,application/pdf,image/png,image/jpeg"
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setUploadFile(e.target.files?.[0] ?? null)
                  }
                  className="w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-slate-100 file:text-navy-900 file:font-semibold hover:file:bg-slate-200 cursor-pointer"
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Dokumen (Sesuai Berkas Asli)
                  </span>
                  <input
                    type="text"
                    value={uploadDocNumber}
                    onChange={(e) => setUploadDocNumber(e.target.value)}
                    placeholder="Isi sesuai nomor pada dokumen asli"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy-900"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">
                    Instansi / Notaris Penerbit
                  </span>
                  <input
                    type="text"
                    value={uploadAuthority}
                    onChange={(e) => setUploadAuthority(e.target.value)}
                    placeholder="Contoh: Kemenkumham RI / OSS-RBA / Notaris"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy-900"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Penerbitan
                  </span>
                  <input
                    type="date"
                    value={uploadIssueDate}
                    onChange={(e) => setUploadIssueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy-900"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">
                    Masa Berlaku (Opsional)
                  </span>
                  <input
                    type="date"
                    value={uploadExpiryDate}
                    onChange={(e) => setUploadExpiryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy-900"
                  />
                </label>
              </div>

              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Status Verifikasi Awal
                </span>
                <select
                  value={uploadStatus}
                  onChange={(e) =>
                    setUploadStatus(e.target.value as 'Draft' | 'Terverifikasi' | 'Kedaluwarsa')
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-navy-900"
                >
                  <option value="Draft">Draft (Menunggu Verifikasi)</option>
                  <option value="Terverifikasi">Terverifikasi</option>
                  <option value="Kedaluwarsa">Kedaluwarsa</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Pemeriksaan Legal
                </span>
                <textarea
                  rows={2}
                  value={uploadNote}
                  onChange={(e) => setUploadNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-800"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadTargetDoc(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uploading || !uploadFile}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Mengunggah...' : 'Simpan ke Brankas Legal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WATERMARKED PREVIEW MODAL */}
      {previewState && (() => {
        const lowerMime = previewState.mimeType.toLowerCase();
        const lowerName = previewState.doc.fileName.toLowerCase();
        const isPdf = lowerMime.includes('pdf') || lowerName.endsWith('.pdf');
        const isImage =
          lowerMime.startsWith('image/') ||
          /\.(png|jpe?g|webp|gif)$/i.test(lowerName);

        return (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="max-w-5xl w-full h-[86vh] rounded-2xl bg-white border border-slate-300 shadow-2xl flex flex-col overflow-hidden">
              <div className="px-5 py-3.5 bg-[#06101E] text-white flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-emerald-300 truncate">
                    PRATINJAU RAHASIA BERWATERMARK · {currentRole.toUpperCase()} ({authStatus.actorLabel})
                  </p>
                  <h3 className="font-display font-bold text-sm sm:text-base truncate">
                    {previewState.doc.categoryTitle} — {previewState.doc.fileName}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {(isImage || isPdf) && (
                    <div className="hidden sm:flex items-center gap-1 bg-white/10 rounded-lg px-1.5 py-1">
                      <button
                        type="button"
                        onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                        className="p-1 rounded hover:bg-white/15 text-white cursor-pointer"
                        title="Perkecil"
                        aria-label="Perkecil dokumen"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono text-[11px] tabular-nums px-1.5 text-slate-200">
                        {Math.round(previewZoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
                        className="p-1 rounded hover:bg-white/15 text-white cursor-pointer"
                        title="Perbesar"
                        aria-label="Perbesar dokumen"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                      {isImage && (
                        <button
                          type="button"
                          onClick={() => setPreviewRotation((r) => (r + 90) % 360)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-white/15 text-[11px] font-semibold text-white cursor-pointer"
                          title="Putar 90°"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                          Putar
                        </button>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(previewState.blobUrl);
                      setPreviewState(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                    Tutup
                  </button>
                </div>
              </div>

              {(isImage || isPdf) && (
                <div className="sm:hidden px-4 py-2 bg-slate-900 text-white flex items-center justify-between border-t border-white/10 text-xs">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                      className="p-1.5 rounded bg-white/10 cursor-pointer"
                      aria-label="Perkecil dokumen"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono tabular-nums px-1">{Math.round(previewZoom * 100)}%</span>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
                      className="p-1.5 rounded bg-white/10 cursor-pointer"
                      aria-label="Perbesar dokumen"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {isImage && (
                    <button
                      type="button"
                      onClick={() => setPreviewRotation((r) => (r + 90) % 360)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 font-semibold cursor-pointer"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      Putar 90°
                    </button>
                  )}
                </div>
              )}

              <div className="relative flex-1 bg-slate-200 overflow-hidden flex items-center justify-center">
                {isPdf ? (
                  <PdfCanvasPreview
                    blobUrl={previewState.blobUrl}
                    title={previewState.doc.fileName}
                    zoom={previewZoom}
                  />
                ) : isImage ? (
                  <div className="w-full h-full overflow-auto cashflow-scrollbar flex p-4 sm:p-8">
                    <div
                      className="relative m-auto bg-white rounded-xl shadow-lg border border-slate-300 p-2 sm:p-3 transition-all duration-200 ease-out shrink-0"
                      style={{
                        width: `${Math.round(previewZoom * 680)}px`,
                        maxWidth: previewZoom <= 1 ? 'min(88vw, 760px)' : 'none',
                      }}
                    >
                      <img
                        src={previewState.blobUrl}
                        alt={previewState.doc.fileName}
                        style={{
                          transform: previewRotation ? `rotate(${previewRotation}deg)` : undefined,
                          transformOrigin: 'center center',
                        }}
                        className={`w-full h-auto object-contain mx-auto transition-transform duration-200 ease-out ${
                          previewZoom <= 1 ? 'max-h-[64vh]' : ''
                        }`}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center bg-white rounded-xl border border-slate-300 max-w-md space-y-3">
                    <FileText className="h-10 w-10 text-navy-900 mx-auto" />
                    <p className="font-display font-bold text-navy-900 text-sm">
                      Pratinjau Langsung Tidak Tersedia untuk Berkas DOCX
                    </p>
                    <p className="text-xs text-slate-600">
                      Gunakan tombol Download sesuai hak akses peran Anda untuk membuka berkas ini.
                    </p>
                  </div>
                )}

                {/* Diagonal Security Watermark Overlay */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 flex flex-col justify-between p-4 overflow-hidden"
                >
                  <div className="flex items-center justify-between text-[10px] sm:text-xs font-mono font-bold text-red-700/65 bg-white/75 backdrop-blur-[1px] px-2.5 py-1 rounded border border-red-200/80 self-start">
                    <span>
                      CONFIDENTIAL · {currentRole.toUpperCase()} ({authStatus.actorLabel})
                    </span>
                  </div>
                  <div className="self-center -rotate-20 text-center space-y-8 opacity-15">
                    <p className="font-mono text-base sm:text-2xl font-extrabold text-red-700 tracking-widest">
                      RAHASIA · DUE DILIGENCE · {currentRole.toUpperCase()} ({authStatus.actorLabel})
                    </p>
                    <p className="font-mono text-xs sm:text-base font-bold text-red-700 tracking-widest">
                      {config.company.companyName} · {new Date().toISOString().slice(0, 10)}
                    </p>
                  </div>
                  <div className="text-[10px] sm:text-xs font-mono font-semibold text-red-700/70 bg-white/75 backdrop-blur-[1px] px-2.5 py-1 rounded border border-red-200/80 self-end">
                    {config.company.companyName} · {new Date().toISOString().slice(0, 10)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

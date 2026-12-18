import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderCheck,
  Plus,
  Printer,
  Recycle,
  UploadCloud,
  X,
} from 'lucide-react';
import type {
  DocumentMilestoneStatus,
  LegalRole,
  MilestoneAuditEntry,
  MilestoneDocumentItem,
  MilestoneReportType,
  MilestoneTrackCategory,
  ProjectConfig,
  ProjectMilestoneWorkspaceData,
  ProjectRiskItem,
} from '../../types/project';
import {
  exportMilestoneReportExcel,
  exportMilestoneReportPDF,
  MILESTONE_REPORT_META,
} from '../../utils/milestoneExporters';
import { PdfCanvasPreview } from '../PdfCanvasPreview';
import { computeMilestoneProgressPercent, computeProjectPerformance } from '../../utils/milestoneMetrics';
import { formatIDRExact } from '../../utils/financialEngine';

interface MilestoneDocumentsAndReportsTabProps {
  mode: 'documents' | 'reports' | 'bumd';
  config: ProjectConfig;
  workspace: ProjectMilestoneWorkspaceData;
  auditLogs: MilestoneAuditEntry[];
  activeRole: LegalRole | null;
  authToken: string | null;
  onWorkspaceUpdated: (ws: ProjectMilestoneWorkspaceData) => void;
}

const REPORT_TYPES: MilestoneReportType[] = [
  'weekly',
  'monthly',
  'financial',
  'delay',
  'disbursement',
  'completed',
  'risk',
];

export function MilestoneDocumentsAndReportsTab({
  mode,
  config,
  workspace,
  auditLogs,
  activeRole,
  authToken,
  onWorkspaceUpdated,
}: MilestoneDocumentsAndReportsTabProps) {
  const [selectedReport, setSelectedReport] = useState<MilestoneReportType>('weekly');
  const [uploadDoc, setUploadDoc] = useState<MilestoneDocumentItem | null>(null);
  const [reviewDoc, setReviewDoc] = useState<MilestoneDocumentItem | null>(null);
  const [previewFile, setPreviewFile] = useState<{ url: string; title: string; mime: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Document upload states
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docNumber, setDocNumber] = useState('');
  const [docIssueDate, setDocIssueDate] = useState('');
  const [docExpiryDate, setDocExpiryDate] = useState('');
  const [docNote, setDocNote] = useState('');
  const [docStatus, setDocStatus] = useState<DocumentMilestoneStatus>('Under Review');

  // Risk form states
  const [riskMilestoneId, setRiskMilestoneId] = useState(workspace.milestones[0]?.id ?? 'ms_1_preparation');
  const [riskTitle, setRiskTitle] = useState('');
  const [riskCategory, setRiskCategory] = useState<MilestoneTrackCategory>('Teknis');
  const [riskSeverity, setRiskSeverity] = useState<ProjectRiskItem['severity']>('Sedang');
  const [riskOwner, setRiskOwner] = useState<ProjectRiskItem['ownerParty']>('Developer – PT FGI');
  const [riskMitigation, setRiskMitigation] = useState('');

  // BUMD waste report states
  const [bumdPeriod, setBumdPeriod] = useState('');
  const [bumdDate, setBumdDate] = useState(new Date().toISOString().slice(0, 10));
  const [bumdVolume, setBumdVolume] = useState(300);
  const [bumdStatus, setBumdStatus] = useState<'Sesuai Komitmen' | 'Perlu Koordinasi' | 'Kendala Lapangan'>('Sesuai Komitmen');
  const [bumdNote, setBumdNote] = useState('');

  const canUploadDoc = (activeRole === 'Admin' || activeRole === 'Developer') && Boolean(authToken);
  const canApproveDoc = (activeRole === 'Admin' || activeRole === 'Investor') && Boolean(authToken);
  const canLogBumd =
    (activeRole === 'Admin' || activeRole === 'Developer' || activeRole === 'BUMD') &&
    Boolean(authToken);
  const canLogRisk = Boolean(activeRole && authToken);

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadDoc || !docFile || !authToken) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file.'));
        reader.readAsDataURL(docFile);
      });
      const res = await fetch(`/api/milestone/documents/${uploadDoc.id}/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          fileName: docFile.name,
          base64Data,
          documentNumber: docNumber,
          issueDate: docIssueDate,
          expiryDate: docExpiryDate,
          reviewNote: docNote,
        }),
      });
      if (res.status === 413) {
        throw new Error('Ukuran file terlalu besar untuk batas upload API (maksimal ~3,2 MB pada serverless).');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah dokumen.');
      onWorkspaceUpdated(data);
      setUploadDoc(null);
      setDocFile(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah dokumen.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateDocStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewDoc || !authToken) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/milestone/documents/${reviewDoc.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          status: docStatus,
          documentNumber: docNumber,
          issueDate: docIssueDate,
          expiryDate: docExpiryDate,
          reviewNote: docNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status dokumen.');
      onWorkspaceUpdated(data);
      setReviewDoc(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui dokumen.');
    } finally {
      setBusy(false);
    }
  };

  const handleAccessDocFile = async (doc: MilestoneDocumentItem, accessMode: 'preview' | 'download') => {
    if (!authToken) {
      setErrorMsg('Silakan login menggunakan akses peran untuk melihat/mengunduh berkas dokumen.');
      return;
    }
    try {
      const res = await fetch(`/api/milestone/files/document/${doc.id}?mode=${accessMode}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Akses berkas ditolak atau berkas belum tersedia.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (accessMode === 'download') {
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.fileName || `${doc.id}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        setPreviewFile({ url, title: `${doc.groupTitle} – ${doc.fileName}`, mime: doc.mimeType });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka dokumen.');
    }
  };

  const handleAddRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/milestone/risks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          milestoneId: riskMilestoneId,
          title: riskTitle,
          category: riskCategory,
          severity: riskSeverity,
          ownerParty: riskOwner,
          mitigationPlan: riskMitigation,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mencatat risiko.');
      onWorkspaceUpdated(data);
      setRiskTitle('');
      setRiskMitigation('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencatat risiko.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateRiskStatus = async (riskId: string, status: ProjectRiskItem['status']) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/milestone/risks/${riskId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status risiko.');
      onWorkspaceUpdated(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui risiko.');
    }
  };

  const handleAddBumdReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/milestone/bumd-reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          reportDate: bumdDate,
          periodLabel: bumdPeriod,
          wasteVolumeTonPerDay: bumdVolume,
          cooperationStatus: bumdStatus,
          serviceComplianceNote: bumdNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan laporan pasokan sampah.');
      onWorkspaceUpdated(data);
      setBumdPeriod('');
      setBumdNote('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan laporan BUMD.');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'documents') {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700 mb-1">
              14 Kelompok Dokumen Proyek <span aria-hidden="true">·</span> Status: Draft / Under Review / Approved / Rejected / Expired
            </p>
            <h3 className="font-display text-xl font-bold text-navy-900">
              Document Milestone &amp; Repositori Verifikasi
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Setiap tahapan implementasi terhubung dengan dokumen pendukung autentik. File rahasia hanya dapat diakses
              sesuai hak peran dan dilindungi watermark.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-navy-900 bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-lg shrink-0">
            Disetujui (Approved): {workspace.documents.filter((d) => d.status === 'Approved').length} /{' '}
            {workspace.documents.length}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex justify-between">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="font-bold px-2 cursor-pointer">
              ×
            </button>
          </div>
        )}

        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="overflow-auto cashflow-scrollbar">
            <table className="w-full min-w-[1040px] text-xs">
              <thead className="bg-navy-900 text-white">
                <tr>
                  <th className="text-center font-semibold px-3 py-3 w-10">No</th>
                  <th className="text-left font-semibold px-3 py-3">Kelompok Dokumen</th>
                  <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">Milestone</th>
                  <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">Status</th>
                  <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">Nomor &amp; Berlaku</th>
                  <th className="text-left font-semibold px-3 py-3">Berkas &amp; Catatan Pemeriksaan</th>
                  <th className="text-center font-semibold px-3 py-3 whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {workspace.documents.map((doc) => {
                  const linkedMs = workspace.milestones.find((m) => m.id === doc.milestoneId);
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-3 py-3 text-center font-mono text-slate-500">{doc.orderNumber}</td>
                      <td className="px-3 py-3">
                        <p className="font-bold text-navy-900">{doc.groupTitle}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 max-w-[260px]">{doc.description}</p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono font-semibold text-navy-900">
                        {linkedMs?.code || doc.milestoneId}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            doc.status === 'Approved'
                              ? 'text-emerald-700'
                              : doc.status === 'Rejected' || doc.status === 'Expired'
                                ? 'text-red-700'
                                : doc.status === 'Under Review'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                          }`}
                        >
                          {doc.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] text-slate-700">
                        <div>No: {doc.documentNumber || '-'}</div>
                        <div className="text-slate-500">
                          Terbit: {doc.issueDate || '-'} · Exp: {doc.expiryDate || '-'}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {doc.fileName ? (
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <span className="font-medium text-emerald-800">{doc.fileName}</span>
                            <button
                              type="button"
                              onClick={() => handleAccessDocFile(doc, 'preview')}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-navy-900 hover:text-emerald-700 cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              Preview
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAccessDocFile(doc, 'download')}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-navy-900 cursor-pointer"
                            >
                              <Download className="h-3 w-3" />
                              Unduh
                            </button>
                          </div>
                        ) : (
                          <p className="text-slate-400 mb-1">Belum ada file diunggah</p>
                        )}
                        <p className="text-[11px] text-slate-600 max-w-[300px]">{doc.reviewNote}</p>
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <div className="flex flex-col gap-1.5">
                          {canUploadDoc && (
                            <button
                              type="button"
                              onClick={() => {
                                setUploadDoc(doc);
                                setDocNumber(doc.documentNumber);
                                setDocIssueDate(doc.issueDate);
                                setDocExpiryDate(doc.expiryDate);
                                setDocNote(doc.reviewNote);
                                setErrorMsg(null);
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded border border-emerald-600 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            >
                              <UploadCloud className="h-3 w-3" />
                              Unggah
                            </button>
                          )}
                          {(canApproveDoc || canUploadDoc) && (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewDoc(doc);
                                setDocStatus(doc.status);
                                setDocNumber(doc.documentNumber);
                                setDocIssueDate(doc.issueDate);
                                setDocExpiryDate(doc.expiryDate);
                                setDocNote(doc.reviewNote);
                                setErrorMsg(null);
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded bg-navy-900 text-[11px] font-semibold text-white hover:bg-navy-800 cursor-pointer"
                            >
                              <FolderCheck className="h-3 w-3" />
                              Status
                            </button>
                          )}
                          {!canUploadDoc && !canApproveDoc && (
                            <span className="text-[11px] text-slate-400">Pratinjau Saja</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Upload Doc Modal */}
        {uploadDoc && (
          <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
              <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
                <h4 className="font-display font-bold text-base">
                  Unggah Dokumen – {uploadDoc.groupTitle}
                </h4>
                <button
                  type="button"
                  onClick={() => setUploadDoc(null)}
                  className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleUploadDocument} className="p-6 space-y-3 text-xs">
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">
                    Berkas Dokumen (PDF / PNG / JPG / DOCX)
                  </span>
                  <input
                    type="file"
                    required
                    accept=".pdf,.png,.jpg,.jpeg,.docx"
                    onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block col-span-2">
                    <span className="font-semibold text-slate-700 block mb-1">Nomor Dokumen Asli</span>
                    <input
                      type="text"
                      value={docNumber}
                      onChange={(e) => setDocNumber(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-slate-700 block mb-1">Tanggal Terbit</span>
                    <input
                      type="date"
                      value={docIssueDate}
                      onChange={(e) => setDocIssueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-slate-700 block mb-1">Masa Berlaku (Opsional)</span>
                    <input
                      type="date"
                      value={docExpiryDate}
                      onChange={(e) => setDocExpiryDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Catatan Pemeriksaan</span>
                  <textarea
                    rows={2}
                    value={docNote}
                    onChange={(e) => setDocNote(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setUploadDoc(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !docFile}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 cursor-pointer"
                  >
                    {busy ? 'Mengunggah...' : 'Unggah ke Data Room'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Review / Status Modal */}
        {reviewDoc && (
          <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
              <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
                <h4 className="font-display font-bold text-base">
                  Status &amp; Tinjauan – {reviewDoc.groupTitle}
                </h4>
                <button
                  type="button"
                  onClick={() => setReviewDoc(null)}
                  className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleUpdateDocStatus} className="p-6 space-y-3 text-xs">
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Status Dokumen</span>
                  <select
                    value={docStatus}
                    onChange={(e) => setDocStatus(e.target.value as DocumentMilestoneStatus)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Under Review">Under Review</option>
                    {canApproveDoc && (
                      <>
                        <option value="Approved">Approved (Wajib Ada Berkas Asli)</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Expired">Expired</option>
                      </>
                    )}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Nomor Dokumen</span>
                  <input
                    type="text"
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Catatan Review</span>
                  <textarea
                    rows={3}
                    value={docNote}
                    onChange={(e) => setDocNote(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReviewDoc(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-navy-900 text-white font-semibold hover:bg-navy-800 cursor-pointer"
                  >
                    {busy ? 'Menyimpan...' : 'Simpan Status'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {previewFile && (
          <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4">
            <div className="w-full max-w-4xl h-[85vh] rounded-2xl bg-white overflow-hidden flex flex-col">
              <div className="px-5 py-3 bg-navy-900 text-white flex items-center justify-between">
                <span className="text-sm font-semibold truncate">{previewFile.title}</span>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(previewFile.url);
                    setPreviewFile(null);
                  }}
                  className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 bg-slate-200 overflow-hidden flex items-center justify-center">
                {previewFile.mime.startsWith('image/') ? (
                  <div className="w-full h-full overflow-auto cashflow-scrollbar flex p-4 sm:p-6">
                    <img
                      src={previewFile.url}
                      alt={previewFile.title}
                      className="m-auto max-h-full max-w-full object-contain bg-white rounded-lg shadow border border-slate-300 p-2"
                    />
                  </div>
                ) : previewFile.mime.includes('pdf') || previewFile.title.toLowerCase().endsWith('.pdf') ? (
                  <PdfCanvasPreview blobUrl={previewFile.url} title={previewFile.title} />
                ) : (
                  <div className="text-xs text-slate-600 p-6">
                    Gunakan tombol Unduh untuk membuka berkas DOCX.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'bumd') {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-semibold text-emerald-700 mb-1">
            Modul Pemantauan Kemitraan Pemda / BUMD (8% Saham SPV)
          </p>
          <h3 className="font-display text-xl font-bold text-navy-900">
            Laporan Pasokan Sampah, Kewajiban Kerja Sama &amp; Kinerja Layanan
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Digunakan oleh BUMD/Pemda, Developer, dan Investor untuk memantau komitmen pasokan harian (target desain{' '}
            {config.operations.capacityTpd} TPD), pelaksanaan perjanjian kerja sama, dan kepatuhan layanan.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-5 space-y-4">
            <h4 className="font-display font-bold text-base text-navy-900 flex items-center gap-2">
              <Recycle className="h-4 w-4 text-emerald-600" />
              Catat Laporan Pasokan &amp; Layanan
            </h4>
            {!canLogBumd ? (
              <p className="text-xs text-slate-600">
                Masuk dengan peran <strong>BUMD</strong>, <strong>Developer</strong>, atau{' '}
                <strong>Admin</strong> untuk mencatat laporan pasokan sampah dan kinerja layanan.
              </p>
            ) : (
              <form onSubmit={handleAddBumdReport} className="space-y-3 text-xs">
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Periode Laporan</span>
                  <input
                    type="text"
                    required
                    value={bumdPeriod}
                    onChange={(e) => setBumdPeriod(e.target.value)}
                    placeholder="Contoh: Minggu ke-2 Januari 2027"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-semibold text-slate-700 block mb-1">Tanggal</span>
                    <input
                      type="date"
                      value={bumdDate}
                      onChange={(e) => setBumdDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-slate-700 block mb-1">Pasokan Aktual (TPD)</span>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={bumdVolume}
                      onChange={(e) => setBumdVolume(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Status Kepatuhan Kerja Sama</span>
                  <select
                    value={bumdStatus}
                    onChange={(e) =>
                      setBumdStatus(
                        e.target.value as 'Sesuai Komitmen' | 'Perlu Koordinasi' | 'Kendala Lapangan'
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Sesuai Komitmen">Sesuai Komitmen</option>
                    <option value="Perlu Koordinasi">Perlu Koordinasi</option>
                    <option value="Kendala Lapangan">Kendala Lapangan</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Catatan Kinerja &amp; Koordinasi</span>
                  <textarea
                    rows={3}
                    required
                    value={bumdNote}
                    onChange={(e) => setBumdNote(e.target.value)}
                    placeholder="Ringkasan ritasi armada, kualitas sampah, atau tindak lanjut Pemda..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 cursor-pointer"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Laporan Pasokan & Layanan'}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-5 space-y-4">
            <h4 className="font-display font-bold text-base text-navy-900">
              Riwayat Laporan Pasokan Sampah &amp; Layanan BUMD
            </h4>
            {workspace.wasteServiceReports.length === 0 ? (
              <p className="text-xs text-slate-500 py-6">
                Belum ada laporan pasokan sampah aktual yang tercatat.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-y border-slate-200 text-slate-700">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Tanggal / Periode</th>
                      <th className="text-right px-3 py-2 font-semibold">Pasokan (TPD)</th>
                      <th className="text-left px-3 py-2 font-semibold">Status</th>
                      <th className="text-left px-3 py-2 font-semibold">Catatan &amp; Pelapor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {workspace.wasteServiceReports.map((rep) => (
                      <tr key={rep.id}>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="font-semibold text-navy-900">{rep.periodLabel}</div>
                          <div className="font-mono text-[11px] text-slate-500">{rep.reportDate}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-navy-900 tabular-nums">
                          {rep.wasteVolumeTonPerDay} TPD
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-emerald-700">
                          {rep.cooperationStatus}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {rep.serviceComplianceNote}{' '}
                          <span className="text-slate-400">· {rep.submittedBy}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // mode === 'reports'
  const perf = computeProjectPerformance(workspace);
  const currentMeta = MILESTONE_REPORT_META[selectedReport];

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-700 mb-1">
            Pusat Pelaporan Eksekutif <span aria-hidden="true">·</span> PDF, Excel &amp; Cetak Langsung
          </p>
          <h3 className="font-display text-xl font-bold text-navy-900">
            Reporting Center – 7 Jenis Laporan Proyek WTE 300 TPD
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Pilih jenis laporan untuk pratinjau langsung, unduh dokumen PDF/Excel, atau cetak untuk rapat Developer,
            Investor, dan BUMD.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportMilestoneReportExcel(selectedReport, workspace, config)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-navy-900 hover:bg-slate-50 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => exportMilestoneReportPDF(selectedReport, workspace, config, auditLogs)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 text-xs font-semibold text-white hover:bg-navy-800 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100 rounded-xl">
        {REPORT_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setSelectedReport(type)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              selectedReport === type
                ? 'bg-navy-900 text-white shadow-sm'
                : 'text-slate-700 hover:bg-white hover:text-navy-900'
            }`}
          >
            {MILESTONE_REPORT_META[type].sheetName}
          </button>
        ))}
      </div>

      {/* Live Report Preview Table */}
      <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="font-display text-lg font-bold text-navy-900">{currentMeta.title}</h4>
            <p className="text-xs text-slate-600 mt-0.5">{currentMeta.subtitle}</p>
          </div>
          <div className="text-xs font-mono text-slate-500">
            Progres Total: {perf.totalProjectProgressPercent}% · Selesai: {perf.completedMilestonesCount}/7
          </div>
        </div>

        {(selectedReport === 'weekly' || selectedReport === 'monthly') && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-y border-slate-200 text-slate-700">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Kode &amp; Tahapan</th>
                  <th className="text-left px-3 py-2 font-semibold">Bidang</th>
                  <th className="text-left px-3 py-2 font-semibold">Status</th>
                  <th className="text-right px-3 py-2 font-semibold">Progres</th>
                  <th className="text-left px-3 py-2 font-semibold">Verifikasi Bukti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {workspace.milestones.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2.5 font-semibold text-navy-900">{m.title}</td>
                    <td className="px-3 py-2.5 text-slate-600">{m.primaryTrack}</td>
                    <td className="px-3 py-2.5">{m.status}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {computeMilestoneProgressPercent(m)}%
                    </td>
                    <td className="px-3 py-2.5">{m.verificationStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(selectedReport === 'financial' || selectedReport === 'disbursement') && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-y border-slate-200 text-slate-700">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Milestone</th>
                  <th className="text-right px-3 py-2 font-semibold">Anggaran</th>
                  <th className="text-right px-3 py-2 font-semibold">Realisasi</th>
                  <th className="text-right px-3 py-2 font-semibold">Sisa Anggaran</th>
                  <th className="text-left px-3 py-2 font-semibold">Status Persetujuan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {workspace.milestones.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2.5 font-semibold text-navy-900">{m.code} · {m.title}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatIDRExact(m.approvedBudget)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                      {formatIDRExact(m.realizedDisbursement)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatIDRExact(m.approvedBudget - m.realizedDisbursement)}
                    </td>
                    <td className="px-3 py-2.5">{m.paymentApprovalStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedReport === 'delay' && (
          <div className="space-y-2 text-xs">
            {workspace.milestones.filter((m) => m.isDelayed || m.status === 'Tertunda').length === 0 ? (
              <p className="text-slate-500 py-4">
                Belum ada milestone yang berstatus Tertunda atau memiliki catatan keterlambatan aktual.
              </p>
            ) : (
              workspace.milestones
                .filter((m) => m.isDelayed || m.status === 'Tertunda')
                .map((m) => (
                  <div key={m.id} className="p-3 rounded-lg border border-red-200 bg-red-50 flex justify-between gap-4">
                    <div>
                      <p className="font-bold text-red-900">{m.title}</p>
                      <p className="text-red-800">{m.delayReason || 'Tidak ada keterangan'}</p>
                    </div>
                    <span className="font-mono font-bold text-red-700 shrink-0">{m.delayDays} Hari</span>
                  </div>
                ))
            )}
          </div>
        )}

        {selectedReport === 'completed' && (
          <div className="space-y-2 text-xs">
            {perf.completedMilestonesCount === 0 ? (
              <p className="text-slate-500 py-4">
                Belum ada milestone yang selesai. Sesuai ketentuan portal, milestone hanya dapat berstatus Selesai
                setelah bukti pekerjaan diunggah dan diverifikasi.
              </p>
            ) : (
              workspace.milestones
                .filter(
                  (m) =>
                    m.status === 'Selesai' &&
                    m.verificationStatus === 'Terverifikasi' &&
                    Boolean(m.workEvidenceFileName)
                )
                .map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-emerald-950">{m.title}</p>
                      <p className="text-emerald-800">
                        Bukti: {m.workEvidenceFileName} · Diverifikasi oleh {m.verifiedBy}
                      </p>
                    </div>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  </div>
                ))
            )}
          </div>
        )}

        {selectedReport === 'risk' && (
          <div className="space-y-5">
            {canLogRisk && (
              <form onSubmit={handleAddRisk} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid sm:grid-cols-12 gap-3 text-xs">
                <div className="sm:col-span-4">
                  <span className="font-semibold text-slate-700 block mb-1">Judul Risiko</span>
                  <input
                    type="text"
                    required
                    value={riskTitle}
                    onChange={(e) => setRiskTitle(e.target.value)}
                    placeholder="Contoh: Keterlambatan Izin Lingkungan"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-700 block mb-1">Milestone</span>
                  <select
                    value={riskMilestoneId}
                    onChange={(e) => setRiskMilestoneId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    {workspace.milestones.map((m) => (
                      <option key={m.id} value={m.id}>{m.code}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-700 block mb-1">Tingkat</span>
                  <select
                    value={riskSeverity}
                    onChange={(e) => setRiskSeverity(e.target.value as ProjectRiskItem['severity'])}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Rendah">Rendah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-700 block mb-1">Bidang</span>
                  <select
                    value={riskCategory}
                    onChange={(e) => setRiskCategory(e.target.value as MilestoneTrackCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Teknis">Teknis</option>
                    <option value="Legal">Legal</option>
                    <option value="Pendanaan">Pendanaan</option>
                    <option value="Pengadaan">Pengadaan</option>
                    <option value="Konstruksi">Konstruksi</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-700 block mb-1">Penanggung Jawab</span>
                  <select
                    value={riskOwner}
                    onChange={(e) => setRiskOwner(e.target.value as ProjectRiskItem['ownerParty'])}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Developer – PT FGI">Developer – PT FGI</option>
                    <option value="Investor">Investor</option>
                    <option value="BUMD/Pemda">BUMD/Pemda</option>
                    <option value="Vendor/EPC">Vendor/EPC</option>
                  </select>
                </div>
                <div className="sm:col-span-10">
                  <input
                    type="text"
                    required
                    value={riskMitigation}
                    onChange={(e) => setRiskMitigation(e.target.value)}
                    placeholder="Rencana mitigasi & tindak lanjut konkret..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-full py-2 rounded-lg bg-navy-900 text-white font-semibold hover:bg-navy-800 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Catat Risiko
                  </button>
                </div>
              </form>
            )}

            {workspace.risks.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Belum ada risiko proyek yang didaftarkan.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {workspace.risks.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                        <span className="font-semibold text-navy-900">{r.severity}</span>
                        <span>·</span>
                        <span>{r.category}</span>
                        <span>·</span>
                        <span>{r.ownerParty}</span>
                      </div>
                      <p className="font-bold text-navy-900 mt-1">{r.title}</p>
                      <p className="text-slate-600 mt-0.5">Tindak lanjut: {r.mitigationPlan}</p>
                    </div>
                    {canLogRisk ? (
                      <select
                        value={r.status}
                        onChange={(e) =>
                          handleUpdateRiskStatus(r.id, e.target.value as ProjectRiskItem['status'])
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold shrink-0"
                      >
                        <option value="Terbuka">Terbuka</option>
                        <option value="Dalam Mitigasi">Dalam Mitigasi</option>
                        <option value="Selesai">Selesai</option>
                      </select>
                    ) : (
                      <span className="font-semibold text-navy-900">{r.status}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

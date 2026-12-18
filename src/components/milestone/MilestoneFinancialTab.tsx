import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileCheck,
  ShieldAlert,
  UploadCloud,
  X,
} from 'lucide-react';
import type {
  LegalRole,
  MilestoneVerificationStatus,
  PaymentApprovalStatus,
  ProjectMilestoneItem,
  ProjectMilestoneWorkspaceData,
} from '../../types/project';
import { formatIDRExact, formatNumberID } from '../../utils/financialEngine';
import { computeMilestoneFinancialRow, computeProjectPerformance } from '../../utils/milestoneMetrics';
import { PdfCanvasPreview } from '../PdfCanvasPreview';

interface MilestoneFinancialTabProps {
  workspace: ProjectMilestoneWorkspaceData;
  activeRole: LegalRole | null;
  authToken: string | null;
  onWorkspaceUpdated: (ws: ProjectMilestoneWorkspaceData) => void;
}

export function MilestoneFinancialTab({
  workspace,
  activeRole,
  authToken,
  onWorkspaceUpdated,
}: MilestoneFinancialTabProps) {
  const [editingFinancial, setEditingFinancial] = useState<ProjectMilestoneItem | null>(null);
  const [evidenceTarget, setEvidenceTarget] = useState<ProjectMilestoneItem | null>(null);
  const [approvalTarget, setApprovalTarget] = useState<ProjectMilestoneItem | null>(null);
  const [previewUrl, setPreviewUrl] = useState<{ url: string; title: string; mime: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Financial form states
  const [approvedBudget, setApprovedBudget] = useState(0);
  const [contractValue, setContractValue] = useState(0);
  const [plannedDisbursement, setPlannedDisbursement] = useState(0);
  const [realizedDisbursement, setRealizedDisbursement] = useState(0);
  const [paymentSchedulePercent, setPaymentSchedulePercent] = useState(0);
  const [paymentTermNote, setPaymentTermNote] = useState('');
  const [verificationStatus, setVerificationStatus] =
    useState<MilestoneVerificationStatus>('Belum Diverifikasi');
  const [verificationNote, setVerificationNote] = useState('');

  // Evidence upload states
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceSummary, setEvidenceSummary] = useState('');

  // Approval states
  const [paymentApprovalStatus, setPaymentApprovalStatus] =
    useState<PaymentApprovalStatus>('Menunggu Bukti Pekerjaan');
  const [paymentApprovalNote, setPaymentApprovalNote] = useState('');

  const perf = computeProjectPerformance(workspace);
  const canEditBudget = activeRole === 'Admin' && Boolean(authToken);
  const canUploadEvidence = (activeRole === 'Admin' || activeRole === 'Developer') && Boolean(authToken);
  const canApprovePayment = (activeRole === 'Admin' || activeRole === 'Investor') && Boolean(authToken);

  const openFinancialEditor = (ms: ProjectMilestoneItem) => {
    setEditingFinancial(ms);
    setApprovedBudget(ms.approvedBudget);
    setContractValue(ms.contractValue);
    setPlannedDisbursement(ms.plannedDisbursement);
    setRealizedDisbursement(ms.realizedDisbursement);
    setPaymentSchedulePercent(ms.paymentSchedulePercent);
    setPaymentTermNote(ms.paymentTermNote);
    setVerificationStatus(ms.verificationStatus);
    setVerificationNote(ms.verificationNote);
    setErrorMsg(null);
  };

  const openApprovalModal = (ms: ProjectMilestoneItem) => {
    setApprovalTarget(ms);
    setPaymentApprovalStatus(ms.paymentApprovalStatus);
    setPaymentApprovalNote(ms.paymentApprovalNote);
    setErrorMsg(null);
  };

  const handleSaveFinancial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFinancial || !authToken) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/milestone/financial/${editingFinancial.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          approvedBudget,
          contractValue,
          plannedDisbursement,
          realizedDisbursement,
          paymentSchedulePercent,
          paymentTermNote,
          verificationStatus,
          verificationNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan data keuangan milestone.');
      onWorkspaceUpdated(data);
      setEditingFinancial(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui keuangan.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvalTarget || !authToken) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/milestone/financial/${approvalTarget.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          paymentApprovalStatus,
          paymentApprovalNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui persetujuan pembayaran.');
      onWorkspaceUpdated(data);
      setApprovalTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui persetujuan.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evidenceTarget || !evidenceFile || !authToken) return;
    if (evidenceFile.size > 15 * 1024 * 1024) {
      setErrorMsg('Ukuran file maksimal 15 MB.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file.'));
        reader.readAsDataURL(evidenceFile);
      });
      const res = await fetch(`/api/milestone/evidence/${evidenceTarget.id}/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          fileName: evidenceFile.name,
          base64Data,
          summary: evidenceSummary,
        }),
      });
      if (res.status === 413) {
        throw new Error('Ukuran payload melebihi batas server. Gunakan file di bawah 3,2 MB untuk deployment serverless.');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah bukti pekerjaan.');
      onWorkspaceUpdated(data);
      setEvidenceTarget(null);
      setEvidenceFile(null);
      setEvidenceSummary('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah bukti pekerjaan.');
    } finally {
      setBusy(false);
    }
  };

  const handleAccessEvidence = async (ms: ProjectMilestoneItem, mode: 'preview' | 'download') => {
    if (!authToken) {
      setErrorMsg('Silakan masuk menggunakan peran Admin, Developer, Investor, atau BUMD untuk melihat bukti pekerjaan.');
      return;
    }
    try {
      const res = await fetch(`/api/milestone/files/evidence/${ms.id}?mode=${mode}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal mengakses bukti pekerjaan.');
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      if (mode === 'download') {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = ms.workEvidenceFileName || `bukti-${ms.code}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
      } else {
        setPreviewUrl({
          url: blobUrl,
          title: `Bukti Pekerjaan ${ms.code} – ${ms.workEvidenceFileName}`,
          mime: ms.workEvidenceMimeType,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat file bukti pekerjaan.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Financial Safeguard Rule Notice */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700 mb-1">
              Kontrol Pencairan Dana Berbasis Verifikasi <span aria-hidden="true">·</span> Tanpa Pencairan Otomatis
            </p>
            <h3 className="font-display text-xl font-bold text-navy-900">
              Financial Milestone &amp; Jadwal Pencairan Dana
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Persentase termin pembayaran diisi manual berdasarkan kesepakatan investor, kontrak EPC, dan jadwal vendor.
              Pembayaran hanya dapat berstatus Siap Diproses setelah bukti pekerjaan dan persetujuan pihak berwenang tersedia.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs shrink-0">
            <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Anggaran Disetujui</p>
              <p className="font-mono font-bold text-navy-900 tabular-nums mt-0.5">
                {formatIDRExact(perf.totalApprovedBudget)}
              </p>
            </div>
            <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Realisasi Pencairan</p>
              <p className="font-mono font-bold text-emerald-700 tabular-nums mt-0.5">
                {formatIDRExact(perf.totalRealizedDisbursement)}
              </p>
            </div>
            <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 col-span-2 sm:col-span-1">
              <p className="text-slate-500">Sisa Anggaran</p>
              <p className="font-mono font-bold text-navy-900 tabular-nums mt-0.5">
                {formatIDRExact(perf.totalRemainingBudget)}
              </p>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="font-bold px-2 cursor-pointer">
              ×
            </button>
          </div>
        )}

        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            Formula terintegrasi: <strong>Sisa Anggaran = Anggaran Disetujui − Realisasi Pengeluaran</strong> ·{' '}
            <strong>Persentase Realisasi = Realisasi Pengeluaran / Anggaran Disetujui × 100%</strong>.
          </span>
        </div>
      </div>

      {/* Main 10-Column Financial Milestone Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-auto cashflow-scrollbar">
          <table className="w-full min-w-[1280px] text-xs">
            <thead className="bg-navy-900 text-white">
              <tr>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">Nama Milestone</th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">Anggaran Disetujui</th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">Nilai Kontrak</th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">Rencana Pencairan</th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">Realisasi Pencairan</th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">Termin % (Manual) / Realisasi %</th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">Sisa Anggaran</th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">Bukti Pekerjaan</th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">Status Verifikasi</th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">Persetujuan Pembayaran</th>
                {(canEditBudget || canUploadEvidence || canApprovePayment) && (
                  <th className="text-center font-semibold px-3 py-3 whitespace-nowrap">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {workspace.milestones.map((ms) => {
                const calc = computeMilestoneFinancialRow(ms);
                return (
                  <tr key={ms.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-3 py-3">
                      <p className="font-bold text-navy-900">
                        {ms.code} · {ms.title.replace(/^MILESTONE \d+ – /, '')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 max-w-[220px]">
                        {ms.paymentTermNote}
                      </p>
                    </td>

                    <td className="px-3 py-3 text-right font-mono tabular-nums text-navy-900 whitespace-nowrap">
                      {formatIDRExact(ms.approvedBudget)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatIDRExact(ms.contractValue)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatIDRExact(ms.plannedDisbursement)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                      {formatIDRExact(ms.realizedDisbursement)}
                    </td>

                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-navy-900">
                        Termin: {formatNumberID(ms.paymentSchedulePercent, 1)}%
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Realisasi: {formatNumberID(calc.realizationPercent, 1)}%
                      </div>
                    </td>

                    <td
                      className={`px-3 py-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        calc.remainingBudget < 0 ? 'text-red-600' : 'text-navy-900'
                      }`}
                    >
                      {formatIDRExact(calc.remainingBudget)}
                    </td>

                    <td className="px-3 py-3">
                      {ms.workEvidenceFileName ? (
                        <div className="space-y-1">
                          <p className="font-medium text-emerald-800 max-w-[180px] truncate" title={ms.workEvidenceFileName}>
                            {ms.workEvidenceFileName}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAccessEvidence(ms, 'preview')}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-navy-900 hover:text-emerald-700 cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              Lihat
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAccessEvidence(ms, 'download')}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-navy-900 cursor-pointer"
                            >
                              <Download className="h-3 w-3" />
                              Unduh
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">Belum diunggah</span>
                      )}
                    </td>

                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          ms.verificationStatus === 'Terverifikasi'
                            ? 'text-emerald-700'
                            : ms.verificationStatus === 'Ditolak'
                              ? 'text-red-700'
                              : ms.verificationStatus === 'Menunggu Verifikasi'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                        }`}
                      >
                        {ms.verificationStatus}
                      </span>
                      {ms.verifiedBy && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{ms.verifiedBy}</p>
                      )}
                    </td>

                    <td className="px-3 py-3 whitespace-nowrap">
                      <div
                        className={`font-semibold ${
                          calc.isPaymentReady || ms.paymentApprovalStatus === 'Disetujui Lengkap'
                            ? 'text-emerald-700'
                            : ms.paymentApprovalStatus === 'Ditahan / Ditolak'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {ms.paymentApprovalStatus}
                      </div>
                      {ms.paymentApprovedBy && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{ms.paymentApprovedBy}</p>
                      )}
                    </td>

                    {(canEditBudget || canUploadEvidence || canApprovePayment) && (
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <div className="flex flex-col gap-1.5 items-stretch">
                          {canUploadEvidence && (
                            <button
                              type="button"
                              onClick={() => {
                                setEvidenceTarget(ms);
                                setEvidenceSummary(ms.workEvidenceSummary || '');
                                setErrorMsg(null);
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded border border-emerald-600 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            >
                              <UploadCloud className="h-3 w-3" />
                              Unggah Bukti
                            </button>
                          )}
                          {canEditBudget && (
                            <button
                              type="button"
                              onClick={() => openFinancialEditor(ms)}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-[11px] font-semibold text-navy-900 hover:bg-slate-100 cursor-pointer"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit Anggaran
                            </button>
                          )}
                          {canApprovePayment && (
                            <button
                              type="button"
                              onClick={() => openApprovalModal(ms)}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded bg-navy-900 text-[11px] font-semibold text-white hover:bg-navy-800 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Persetujuan
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Edit Financial & Verification (Admin) */}
      {editingFinancial && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <h4 className="font-display font-bold text-base">
                Kelola Anggaran &amp; Termin – {editingFinancial.code}
              </h4>
              <button
                type="button"
                onClick={() => setEditingFinancial(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveFinancial} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Anggaran Disetujui (Rp)</span>
                  <input
                    type="number"
                    min={0}
                    value={approvedBudget}
                    onChange={(e) => setApprovedBudget(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Nilai Kontrak (Rp)</span>
                  <input
                    type="number"
                    min={0}
                    value={contractValue}
                    onChange={(e) => setContractValue(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Rencana Pencairan (Rp)</span>
                  <input
                    type="number"
                    min={0}
                    value={plannedDisbursement}
                    onChange={(e) => setPlannedDisbursement(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Realisasi Pencairan (Rp)</span>
                  <input
                    type="number"
                    min={0}
                    value={realizedDisbursement}
                    onChange={(e) => setRealizedDisbursement(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">
                    Persentase Pembayaran Manual (%) – Kesepakatan Investor / Kontrak EPC
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={paymentSchedulePercent}
                    onChange={(e) => setPaymentSchedulePercent(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Status Verifikasi Pekerjaan</span>
                  <select
                    value={verificationStatus}
                    onChange={(e) =>
                      setVerificationStatus(e.target.value as MilestoneVerificationStatus)
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Belum Diverifikasi">Belum Diverifikasi</option>
                    <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                    <option value="Terverifikasi">Terverifikasi (Wajib Ada Bukti Kerja)</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="font-semibold text-slate-700 block mb-1">Dasar Kesepakatan Termin Pembayaran</span>
                <input
                  type="text"
                  value={paymentTermNote}
                  onChange={(e) => setPaymentTermNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-slate-700 block mb-1">Catatan Verifikasi</span>
                <input
                  type="text"
                  value={verificationNote}
                  onChange={(e) => setVerificationNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingFinancial(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 cursor-pointer"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Anggaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Upload Work Evidence */}
      {evidenceTarget && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck className="h-4 w-4 text-emerald-400" />
                <h4 className="font-display font-bold text-base">
                  Unggah Bukti Pekerjaan – {evidenceTarget.code}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setEvidenceTarget(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleUploadEvidence} className="p-6 space-y-4 text-xs">
              <label className="block">
                <span className="font-semibold text-slate-700 block mb-1">
                  File Bukti Pekerjaan (PDF / PNG / JPG / DOCX)
                </span>
                <input
                  type="file"
                  required
                  accept=".pdf,.png,.jpg,.jpeg,.docx"
                  onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-700 block mb-1">Ringkasan Bukti Pekerjaan</span>
                <textarea
                  rows={3}
                  required
                  value={evidenceSummary}
                  onChange={(e) => setEvidenceSummary(e.target.value)}
                  placeholder="Jelaskan nomor BA, tanggal inspeksi, atau output pekerjaan..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEvidenceTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy || !evidenceFile}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 cursor-pointer"
                >
                  {busy ? 'Mengunggah...' : 'Unggah & Ajukan Verifikasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Payment Approval (Investor / Admin) */}
      {approvalTarget && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <h4 className="font-display font-bold text-base">
                Otorisasi Persetujuan Pembayaran – {approvalTarget.code}
              </h4>
              <button
                type="button"
                onClick={() => setApprovalTarget(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveApproval} className="p-6 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <p>
                  <strong>Bukti Pekerjaan:</strong>{' '}
                  {approvalTarget.workEvidenceFileName || 'Belum diunggah'}
                </p>
                <p>
                  <strong>Status Verifikasi:</strong> {approvalTarget.verificationStatus}
                </p>
                <p>
                  <strong>Termin Pembayaran Manual:</strong>{' '}
                  {formatNumberID(approvalTarget.paymentSchedulePercent, 1)}% (
                  {formatIDRExact(approvalTarget.plannedDisbursement)})
                </p>
              </div>

              <label className="block">
                <span className="font-semibold text-slate-700 block mb-1">Keputusan Persetujuan</span>
                <select
                  value={paymentApprovalStatus}
                  onChange={(e) => setPaymentApprovalStatus(e.target.value as PaymentApprovalStatus)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="Menunggu Bukti Pekerjaan">Menunggu Bukti Pekerjaan</option>
                  <option value="Disetujui Investor">Disetujui Investor</option>
                  <option value="Siap Diproses">Siap Diproses</option>
                  <option value="Disetujui Lengkap">Disetujui Lengkap</option>
                  <option value="Ditahan / Ditolak">Ditahan / Ditolak</option>
                </select>
              </label>

              <label className="block">
                <span className="font-semibold text-slate-700 block mb-1">Catatan Persetujuan / Komite</span>
                <textarea
                  rows={3}
                  value={paymentApprovalNote}
                  onChange={(e) => setPaymentApprovalNote(e.target.value)}
                  placeholder="Catatan verifikasi pencairan atau alasan penahanan..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApprovalTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-navy-900 text-white font-semibold hover:bg-navy-800 cursor-pointer"
                >
                  {busy ? 'Memproses...' : 'Simpan Persetujuan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl h-[85vh] rounded-2xl bg-white overflow-hidden flex flex-col">
            <div className="px-5 py-3 bg-navy-900 text-white flex items-center justify-between">
              <span className="text-sm font-semibold truncate">{previewUrl.title}</span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewUrl.url);
                  setPreviewUrl(null);
                }}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 bg-slate-200 overflow-hidden flex items-center justify-center">
              {previewUrl.mime.startsWith('image/') ? (
                <div className="w-full h-full overflow-auto cashflow-scrollbar flex p-4 sm:p-6">
                  <img
                    src={previewUrl.url}
                    alt={previewUrl.title}
                    className="m-auto max-h-full max-w-full object-contain bg-white rounded-lg shadow border border-slate-300 p-2"
                  />
                </div>
              ) : previewUrl.mime.includes('pdf') || previewUrl.title.toLowerCase().endsWith('.pdf') ? (
                <PdfCanvasPreview blobUrl={previewUrl.url} title={previewUrl.title} />
              ) : (
                <div className="text-center text-xs text-slate-600 p-6">
                  Pratinjau langsung hanya tersedia untuk PDF dan gambar. Silakan gunakan tombol Unduh untuk DOCX.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

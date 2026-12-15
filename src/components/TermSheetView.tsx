import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  FileDown,
  FileText,
  Printer,
  RotateCcw,
  Save,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_TERM_SHEET_DATA,
  TERM_SHEET_BINDING_MATRIX,
  TERM_SHEET_GOVERNANCE_RULES,
} from '../data/defaultProjectData';
import type {
  ProjectConfig,
  TermSheetData,
  TermSheetPartyApproval,
  TermSheetStatus,
} from '../types/project';
import { exportTermSheetDOCX, exportTermSheetPDF } from '../utils/exporters';
import { formatIDRExact, formatNumberID } from '../utils/financialEngine';

interface TermSheetViewProps {
  config: ProjectConfig;
  onBackToPortal: () => void;
}

const STATUS_OPTIONS: TermSheetStatus[] = ['Draft', 'Under Review', 'Agreed', 'Final'];

export function TermSheetView({ config, onBackToPortal }: TermSheetViewProps) {
  const [termSheet, setTermSheet] = useState<TermSheetData>(DEFAULT_TERM_SHEET_DATA);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [editCapitalMode, setEditCapitalMode] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/termsheet')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Term sheet load failed'))))
      .then((data: TermSheetData) => {
        if (active && data && Array.isArray(data.capitalItems)) {
          setTermSheet(data);
        }
      })
      .catch(() => {
        // fallback to DEFAULT_TERM_SHEET_DATA
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalCapital = termSheet.capitalItems.reduce((sum, item) => sum + item.amount, 0);
  const totalTranchePercent = termSheet.tranches.reduce((sum, t) => sum + t.allocationPercent, 0);

  const persistTermSheet = async (nextState: TermSheetData, customMessage?: string) => {
    setSaving(true);
    setSaveNotice(null);
    try {
      const res = await fetch('/api/termsheet', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextState),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan Term Sheet.');
      }
      setTermSheet(data as TermSheetData);
      setSaveNotice({
        type: 'ok',
        text: customMessage ?? 'Pembaruan Term Sheet tersimpan ke database server.',
      });
    } catch (err) {
      setSaveNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan Term Sheet.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setSaving(true);
    setSaveNotice(null);
    try {
      const res = await fetch('/api/termsheet/reset', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mereset Term Sheet.');
      }
      setTermSheet(data as TermSheetData);
      setEditCapitalMode(false);
      setSaveNotice({
        type: 'ok',
        text: 'Term Sheet dikembalikan ke ketentuan awal proyek WTE 300 TPD.',
      });
    } catch (err) {
      setSaveNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mereset Term Sheet.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadDocx = async () => {
    setExportingDocx(true);
    try {
      await exportTermSheetDOCX(config, termSheet);
    } finally {
      setExportingDocx(false);
    }
  };

  const updateApproval = (
    partyId: TermSheetPartyApproval['partyId'],
    patch: Partial<TermSheetPartyApproval>
  ) => {
    setTermSheet((prev) => ({
      ...prev,
      approvals: prev.approvals.map((a) => (a.partyId === partyId ? { ...a, ...patch } : a)),
    }));
  };

  const toggleStage = (step: number) => {
    setTermSheet((prev) => ({
      ...prev,
      stages: prev.stages.map((s) => (s.step === step ? { ...s, completed: !s.completed } : s)),
    }));
  };

  return (
    <div className="bg-slate-100 min-h-screen">
      {/* Executive Header & Document Toolbar */}
      <div className="bg-[#06101E] text-white border-b border-white/10 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Portal Utama
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Term Sheet
              </button>
              <button
                type="button"
                onClick={() => exportTermSheetPDF(config, termSheet)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadDocx}
                disabled={exportingDocx}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-navy-950 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <FileText className="h-3.5 w-3.5" />
                {exportingDocx ? 'Menyiapkan DOCX...' : 'Download DOCX'}
              </button>
            </div>
          </div>

          <p className="text-xs font-semibold text-emerald-300 mb-1.5">
            LEGAL BUSINESS PROPOSAL &amp; INVESTMENT TERM SHEET <span aria-hidden="true">·</span>{' '}
            {config.company.companyName}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            TERM SHEET &amp; STRUKTUR KERJA SAMA INVESTASI WTE 300 TPD
          </h1>

          {/* Document Status & Save Toolbar */}
          <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-slate-400 font-medium">Status Dokumen:</span>
              <div className="flex items-center gap-1 p-1 bg-white/10 rounded-lg">
                {STATUS_OPTIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTermSheet((prev) => ({ ...prev, status: st }))}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      termSheet.status === st
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDefault}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Default
              </button>
              <button
                type="button"
                onClick={() => persistTermSheet(termSheet)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-navy-900 hover:bg-slate-100 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Menyimpan...' : 'Simpan Term Sheet'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Paper-style Legal Document Container */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {saveNotice && (
          <div
            className={`no-print p-4 rounded-xl border text-sm flex items-center gap-2.5 ${
              saveNotice.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{saveNotice.text}</span>
          </div>
        )}

        {loading && (
          <div className="no-print p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-500 text-center">
            Memuat dokumen Term Sheet dari server...
          </div>
        )}

        <article className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-sm">
          {/* Formal Legal Document Masthead (Visible both on screen & in print) */}
          <div className="p-6 sm:p-10 border-b border-slate-200 bg-slate-50/70">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  {config.company.companyName} · {config.company.headquarters}
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-navy-900">
                  TERM SHEET &amp; STRUKTUR KERJA SAMA INVESTASI WTE 300 TPD
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Integrated Waste Management and Renewable Energy Project – 300 Ton Per Day
                </p>
              </div>

              <div className="text-left sm:text-right text-xs space-y-1 shrink-0">
                <p className="font-mono font-semibold text-navy-900">
                  No. Dokumen: {termSheet.documentNumber}
                </p>
                <p className="text-slate-600">Tanggal: {termSheet.documentDate}</p>
                <p className="font-semibold text-emerald-700">
                  Status: {termSheet.status}
                </p>
              </div>
            </div>

            {/* Legal Framing & Binding Disclaimer */}
            <div className="mt-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
              <Scale className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-950 leading-relaxed space-y-1">
                <p className="font-bold">
                  Pernyataan Sifat Dokumen (Kesepakatan Awal — Non-Binding &amp; Klausul Mengikat Tertentu):
                </p>
                <p>
                  Term Sheet ini merupakan dokumen kesepakatan awal yang merangkum pokok-pokok
                  struktur investasi dan kerja sama proyek WTE 300 TPD. Sifat mengikat atau tidak
                  mengikat setiap klausul dinyatakan secara tegas pada Bagian E dokumen ini.
                  Dokumen final tunduk sepenuhnya pada hasil uji tuntas (<em>due diligence</em>),
                  pemeriksaan hukum (<em>legal review</em>), persetujuan organ berwenang masing-masing
                  pihak, serta penandatanganan perjanjian definitif (<em>Shareholders Agreement</em>{' '}
                  dan Perjanjian Kerja Sama Pemda).
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-10 space-y-10">
            {/* A. STRUKTUR KEPEMILIKAN SPV */}
            <section>
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">Pasal A · Kepemilikan Saham</p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-navy-900">
                    A. Struktur Kepemilikan Special Purpose Vehicle (SPV)
                  </h3>
                </div>
                <span className="text-xs font-semibold text-slate-500">Permanen · Total 100%</span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-navy-900 text-white text-xs">
                    <tr>
                      <th className="text-left font-semibold px-5 py-3">Pemegang Saham SPV</th>
                      <th className="text-right font-semibold px-5 py-3">Persentase Saham</th>
                      <th className="text-left font-semibold px-5 py-3">Sifat Kepemilikan</th>
                      <th className="text-left font-semibold px-5 py-3">Peran Strategis Utama</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="px-5 py-3.5 font-semibold text-navy-900">
                        BUMD / Mitra Pemerintah Daerah
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-sky-700 tabular-nums">
                        8%
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">Saham Permanen SPV</td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        Mitra strategis pemerintah, partisipasi kelembagaan SPV, pengawasan tata kelola.
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 font-semibold text-navy-900">Investor</td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        62%
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">Saham Permanen SPV</td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        Pendanaan mesin WTE, konstruksi sipil/infrastruktur, dan modal kerja proyek.
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 font-semibold text-navy-900">
                        Developer ({config.company.companyName})
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-amber-700 tabular-nums">
                        30%
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">Saham Permanen SPV</td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        Pengembangan proyek, koordinasi teknologi, persiapan konstruksi, komersial &amp; implementasi.
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-bold">
                      <td className="px-5 py-3 text-navy-900">TOTAL KEPEMILIKAN SAHAM SPV</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-navy-900">100%</td>
                      <td colSpan={2} className="px-5 py-3 text-xs font-normal text-slate-600">
                        Struktur kepemilikan permanen mengikuti ketentuan RUPS &amp; Shareholders Agreement.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* B. KONTRIBUSI PENDANAAN (EDITABLE) */}
            <section className="pt-8 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    Pasal B · Kontribusi Modal Investor (Dapat Diedit)
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-navy-900">
                    B. Kontribusi Pendanaan &amp; Jadwal Penyetoran Modal
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setEditCapitalMode((prev) => !prev)}
                  className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-navy-900 cursor-pointer self-start sm:self-auto"
                >
                  <Edit3 className="h-3.5 w-3.5 text-emerald-600" />
                  {editCapitalMode ? 'Selesai Edit Nilai & Jadwal' : 'Edit Nilai & Jadwal Modal'}
                </button>
              </div>

              <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                Investor menyediakan setoran modal untuk pengadaan mesin dan peralatan WTE, konstruksi
                sipil dan infrastruktur, serta modal kerja proyek. Rincian nilai dan jadwal penyetoran
                modal di bawah ini bersifat indikatif dan dapat disesuaikan dengan kesepakatan final
                para pihak.
              </p>

              {/* Capital Allocation Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden mb-6">
                <table className="w-full text-sm">
                  <thead className="bg-navy-900 text-white text-xs">
                    <tr>
                      <th className="text-left font-semibold px-5 py-3">Komponen Setoran Modal</th>
                      <th className="text-left font-semibold px-5 py-3">Cakupan Penggunaan Dana</th>
                      <th className="text-right font-semibold px-5 py-3">Nilai Indikatif (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {termSheet.capitalItems.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-semibold text-navy-900">
                          {editCapitalMode ? (
                            <input
                              type="text"
                              value={item.label}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTermSheet((prev) => ({
                                  ...prev,
                                  capitalItems: prev.capitalItems.map((c, i) =>
                                    i === idx ? { ...c, label: val } : c
                                  ),
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs font-semibold"
                            />
                          ) : (
                            item.label
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {editCapitalMode ? (
                            <input
                              type="text"
                              value={item.scope}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTermSheet((prev) => ({
                                  ...prev,
                                  capitalItems: prev.capitalItems.map((c, i) =>
                                    i === idx ? { ...c, scope: val } : c
                                  ),
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs"
                            />
                          ) : (
                            item.scope
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums text-navy-900 whitespace-nowrap">
                          {editCapitalMode ? (
                            <input
                              type="number"
                              min={0}
                              step={500000000}
                              value={item.amount}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val) && val >= 0) {
                                  setTermSheet((prev) => ({
                                    ...prev,
                                    capitalItems: prev.capitalItems.map((c, i) =>
                                      i === idx ? { ...c, amount: val } : c
                                    ),
                                  }));
                                }
                              }}
                              className="w-48 px-2.5 py-1.5 rounded border border-slate-300 text-right font-mono text-xs"
                            />
                          ) : (
                            formatIDRExact(item.amount)
                          )}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 font-bold">
                      <td colSpan={2} className="px-5 py-3.5 text-navy-900">
                        TOTAL KOMITMEN PENDANAAN INDIKATIF
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                        {formatIDRExact(totalCapital)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Tranche Schedule Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-navy-900 text-xs border-b border-slate-200">
                    <tr>
                      <th className="text-left font-semibold px-5 py-3">Jadwal Penyetoran (Tranche)</th>
                      <th className="text-left font-semibold px-5 py-3">Syarat Pencairan (Conditions Precedent)</th>
                      <th className="text-right font-semibold px-5 py-3">Porsi</th>
                      <th className="text-right font-semibold px-5 py-3">Estimasi Nilai</th>
                      <th className="text-left font-semibold px-5 py-3">Target Jadwal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {termSheet.tranches.map((tr, idx) => (
                      <tr key={tr.id}>
                        <td className="px-5 py-3 font-semibold text-navy-900">
                          {editCapitalMode ? (
                            <input
                              type="text"
                              value={tr.trancheName}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTermSheet((prev) => ({
                                  ...prev,
                                  tranches: prev.tranches.map((x, i) =>
                                    i === idx ? { ...x, trancheName: val } : x
                                  ),
                                }));
                              }}
                              className="w-full px-2 py-1 rounded border border-slate-300 text-xs"
                            />
                          ) : (
                            tr.trancheName
                          )}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600">
                          {editCapitalMode ? (
                            <input
                              type="text"
                              value={tr.milestoneTrigger}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTermSheet((prev) => ({
                                  ...prev,
                                  tranches: prev.tranches.map((x, i) =>
                                    i === idx ? { ...x, milestoneTrigger: val } : x
                                  ),
                                }));
                              }}
                              className="w-full px-2 py-1 rounded border border-slate-300 text-xs"
                            />
                          ) : (
                            tr.milestoneTrigger
                          )}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-navy-900">
                          {editCapitalMode ? (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={tr.allocationPercent}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val) && val >= 0 && val <= 100) {
                                  setTermSheet((prev) => ({
                                    ...prev,
                                    tranches: prev.tranches.map((x, i) =>
                                      i === idx ? { ...x, allocationPercent: val } : x
                                    ),
                                  }));
                                }
                              }}
                              className="w-16 px-2 py-1 rounded border border-slate-300 text-right font-mono text-xs"
                            />
                          ) : (
                            `${tr.allocationPercent}%`
                          )}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatIDRExact(totalCapital * (tr.allocationPercent / 100))}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {editCapitalMode ? (
                            <input
                              type="text"
                              value={tr.targetTimeline}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTermSheet((prev) => ({
                                  ...prev,
                                  tranches: prev.tranches.map((x, i) =>
                                    i === idx ? { ...x, targetTimeline: val } : x
                                  ),
                                }));
                              }}
                              className="w-36 px-2 py-1 rounded border border-slate-300 text-xs"
                            />
                          ) : (
                            tr.targetTimeline
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {Math.abs(totalTranchePercent - 100) > 0.01 && (
                <p className="text-xs font-semibold text-amber-700 mt-2">
                  Catatan Jadwal Setoran: Total porsi tranche saat ini {totalTranchePercent}% (disarankan tepat 100%).
                </p>
              )}
            </section>

            {/* C. KEBIJAKAN DIVIDEN & D. PARAMETER PROYEK */}
            <section className="pt-8 border-t border-slate-200 grid lg:grid-cols-2 gap-8">
              {/* C. Kebijakan Dividen */}
              <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/70">
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Pasal C · Kebijakan Distribusi Laba
                </p>
                <h3 className="font-display text-lg font-bold text-navy-900 mb-4">
                  C. Kebijakan Dividen SPV
                </h3>
                <ul className="space-y-3 text-sm text-slate-700 leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-1" />
                    <span>
                      <strong>60% laba bersih yang dapat dibagikan</strong> dialokasikan sebagai dividen
                      pemegang saham (dibagikan proporsional: BUMD 8%, Investor 62%, Developer 30%).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-navy-800 shrink-0 mt-1" />
                    <span>
                      <strong>40% ditahan</strong> sebagai laba ditahan perusahaan (
                      <em>retained earnings</em>) guna penguatan modal dan pemeliharaan fasilitas SPV.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-amber-700 shrink-0 mt-1" />
                    <span>
                      Seluruh pembagian dividen wajib mengikuti ketentuan hukum yang berlaku, cadangan
                      wajib undang-undang perseroan, kewajiban kontraktual perusahaan, dan keputusan
                      sah Rapat Umum Pemegang Saham (RUPS).
                    </span>
                  </li>
                </ul>
              </div>

              {/* D. Parameter Proyek */}
              <div className="p-6 rounded-xl border border-slate-200 bg-white">
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Pasal D · Parameter Teknis &amp; Tarif Dasar
                </p>
                <h3 className="font-display text-lg font-bold text-navy-900 mb-4">
                  D. Parameter Proyek WTE 300 TPD
                </h3>
                <dl className="divide-y divide-slate-200 text-sm">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-600">Kapasitas Pengolahan</dt>
                    <dd className="font-mono font-bold text-navy-900 tabular-nums">
                      {formatNumberID(config.operations.capacityTpd, 0)} ton/hari
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-600">Operasi Tahunan</dt>
                    <dd className="font-mono font-bold text-navy-900 tabular-nums">
                      {formatNumberID(config.operations.operatingDays, 0)} hari/tahun
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-600">Tipping Fee Pengolahan (Terpisah)</dt>
                    <dd className="font-mono font-bold text-emerald-700 tabular-nums">
                      {formatIDRExact(config.pricing.tippingFeePerTon)}/ton
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-600">Jasa Pelayanan Pemda (Terpisah)</dt>
                    <dd className="font-mono font-bold text-navy-900 tabular-nums">
                      {formatIDRExact(config.pricing.pemdaTransportFeePerTon)}/ton
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            {/* E. TATA KELOLA & SIFAT MENGIKAT KLAUSUL */}
            <section className="pt-8 border-t border-slate-200 space-y-6">
              <div>
                <p className="text-xs font-semibold text-emerald-700">
                  Pasal E · Corporate Governance &amp; Legal Framing
                </p>
                <h3 className="font-display text-lg sm:text-xl font-bold text-navy-900">
                  E. Tata Kelola SPV, Hak Suara, Audit &amp; Penyelesaian Sengketa
                </h3>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                {TERM_SHEET_GOVERNANCE_RULES.map((rule) => (
                  <div
                    key={rule.title}
                    className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                  >
                    <h4 className="font-display font-bold text-sm text-navy-900">{rule.title}</h4>
                    <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
                      {rule.items.map((line) => (
                        <li key={line}>• {line}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Binding vs Non-Binding Explicit Matrix */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3 bg-navy-900 text-white text-xs font-semibold">
                  Matriks Ketegasan Sifat Mengikat dan Tidak Mengikat Setiap Klausul
                </div>
                <table className="w-full text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-navy-900 text-xs">
                    <tr>
                      <th className="text-left font-semibold px-5 py-2.5">Kelompok Klausul</th>
                      <th className="text-left font-semibold px-5 py-2.5">Status Hukum</th>
                      <th className="text-left font-semibold px-5 py-2.5">Penjelasan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {TERM_SHEET_BINDING_MATRIX.map((row) => (
                      <tr key={row.clause}>
                        <td className="px-5 py-3 font-semibold text-navy-900">{row.clause}</td>
                        <td
                          className={`px-5 py-3 font-semibold whitespace-nowrap ${
                            row.nature.startsWith('Mengikat')
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {row.nature}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600">{row.explanation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* F. TAHAPAN DOKUMEN */}
            <section className="pt-8 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    Pasal F · Alur Penyelesaian Transaksi
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-navy-900">
                    F. Tahapan Dokumen menuju Financial Close (8 Tahap)
                  </h3>
                </div>
                <p className="no-print text-xs text-slate-500">
                  Klik tahap di bawah ini untuk menandai progres penyelesaian dokumen.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {termSheet.stages.map((stage) => (
                  <button
                    key={stage.step}
                    type="button"
                    onClick={() => toggleStage(stage.step)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      stage.completed
                        ? 'bg-emerald-50 border-emerald-300'
                        : 'bg-white border-slate-200 hover:border-navy-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-xs font-bold text-navy-900">
                        Tahap 0{stage.step}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          stage.completed ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {stage.completed ? 'Selesai' : 'Menunggu'}
                      </span>
                    </div>
                    <p className="font-display font-bold text-sm text-navy-900 mb-1">
                      {stage.title}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">{stage.description}</p>
                  </button>
                ))}
              </div>
            </section>

            {/* G. KOLOM PERSETUJUAN & TANDA TANGAN PARA PIHAK */}
            <section className="pt-8 border-t border-slate-200">
              <div className="mb-5">
                <p className="text-xs font-semibold text-emerald-700">
                  Pasal G · Pengesahan Awal Para Pihak
                </p>
                <h3 className="font-display text-lg sm:text-xl font-bold text-navy-900">
                  G. Kolom Persetujuan &amp; Tanda Tangan BUMD, Investor, dan Developer
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Lengkapi data pejabat berwenang dan status persetujuan masing-masing pihak sebelum
                  mencetak atau mengekspor dokumen PDF/DOCX.
                </p>
              </div>

              <div className="grid lg:grid-cols-3 gap-5">
                {termSheet.approvals.map((party) => (
                  <div
                    key={party.partyId}
                    className="p-5 rounded-xl border border-slate-300 bg-slate-50/40 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div>
                        <p className="text-[11px] font-mono font-bold text-emerald-700">
                          Kepemilikan SPV Permanen: {party.sharePercent}%
                        </p>
                        <h4 className="font-display font-bold text-sm text-navy-900 mt-0.5">
                          {party.partyTitle}
                        </h4>
                      </div>

                      <label className="block">
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Status Persetujuan
                        </span>
                        <select
                          value={party.approvalStatus}
                          onChange={(e) =>
                            updateApproval(party.partyId, {
                              approvalStatus: e.target
                                .value as TermSheetPartyApproval['approvalStatus'],
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-navy-900"
                        >
                          <option value="Menunggu Tinjauan">Menunggu Tinjauan</option>
                          <option value="Disetujui Secara Prinsip">Disetujui Secara Prinsip</option>
                          <option value="Ditandatangani">Ditandatangani</option>
                        </select>
                      </label>

                      <label className="block">
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Nama Entitas / Instansi
                        </span>
                        <input
                          type="text"
                          value={party.entityName}
                          onChange={(e) =>
                            updateApproval(party.partyId, { entityName: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-navy-900"
                        />
                      </label>

                      <label className="block">
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Nama Penandatangan
                        </span>
                        <input
                          type="text"
                          value={party.signatoryName}
                          placeholder="Nama pejabat berwenang"
                          onChange={(e) =>
                            updateApproval(party.partyId, { signatoryName: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-navy-900"
                        />
                      </label>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                          <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Jabatan
                          </span>
                          <input
                            type="text"
                            value={party.signatoryTitle}
                            onChange={(e) =>
                              updateApproval(party.partyId, { signatoryTitle: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-navy-900"
                          />
                        </label>
                        <label className="block">
                          <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Tanggal
                          </span>
                          <input
                            type="date"
                            value={party.signedDate}
                            onChange={(e) =>
                              updateApproval(party.partyId, { signedDate: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-navy-900"
                          />
                        </label>
                      </div>

                      <label className="block">
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Catatan Persetujuan
                        </span>
                        <textarea
                          rows={2}
                          value={party.remarks}
                          onChange={(e) =>
                            updateApproval(party.partyId, { remarks: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
                        />
                      </label>
                    </div>

                    {/* Signature Line Box */}
                    <div className="pt-4 border-t border-dashed border-slate-300">
                      <div className="h-16 rounded-lg border border-slate-200 bg-white flex items-end justify-between px-3 py-2">
                        <span className="text-[10px] text-slate-400">Tanda Tangan &amp; Stempel</span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {party.signedDate || '____ / ____ / 202_'}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-navy-900 mt-2 truncate">
                        {party.signatoryName || '____________________________'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{party.signatoryTitle}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </article>
      </div>
    </div>
  );
}

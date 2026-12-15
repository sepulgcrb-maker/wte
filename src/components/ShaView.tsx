import { useEffect, useState } from 'react';
import {
  AlertTriangle,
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
import { DEFAULT_SHA_DATA } from '../data/defaultProjectData';
import type {
  ProjectConfig,
  ShaData,
  ShaPartyIdentity,
  ShaReviewFlag,
  ShaStatus,
} from '../types/project';
import { exportShaDOCX, exportShaPDF } from '../utils/exporters';
import { formatIDRExact, formatNumberID } from '../utils/financialEngine';

interface ShaViewProps {
  config: ProjectConfig;
  onBackToPortal: () => void;
}

const SHA_STATUS_OPTIONS: ShaStatus[] = ['Draft', 'Review', 'Agreed', 'Final'];
const REVIEW_FLAG_OPTIONS: ShaReviewFlag[] = [
  'Selaras Term Sheet',
  'Perlu Negosiasi',
  'Perlu Pemeriksaan Hukum',
  'Perlu Negosiasi & Pemeriksaan Hukum',
];

export function ShaView({ config, onBackToPortal }: ShaViewProps) {
  const [sha, setSha] = useState<ShaData>(DEFAULT_SHA_DATA);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [editClausesMode, setEditClausesMode] = useState(false);
  const [clauseFilter, setClauseFilter] = useState<'all' | 'needs_review' | 'aligned'>('all');
  const [saveNotice, setSaveNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/sha')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('SHA load failed'))))
      .then((data: ShaData) => {
        if (active && data && Array.isArray(data.clauses) && Array.isArray(data.parties)) {
          setSha(data);
        }
      })
      .catch(() => {
        // fallback to DEFAULT_SHA_DATA
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const needsReviewCount = sha.clauses.filter(
    (c) => c.reviewFlag !== 'Selaras Term Sheet'
  ).length;
  const alignedCount = sha.clauses.length - needsReviewCount;

  const visibleClauses = sha.clauses.filter((c) => {
    if (clauseFilter === 'needs_review') return c.reviewFlag !== 'Selaras Term Sheet';
    if (clauseFilter === 'aligned') return c.reviewFlag === 'Selaras Term Sheet';
    return true;
  });

  const persistSha = async (nextState: ShaData, customMessage?: string) => {
    setSaving(true);
    setSaveNotice(null);
    try {
      const res = await fetch('/api/sha', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextState),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan rancangan SHA.');
      }
      setSha(data as ShaData);
      setSaveNotice({
        type: 'ok',
        text: customMessage ?? 'Rancangan Shareholders Agreement (SHA) berhasil disimpan ke server.',
      });
    } catch (err) {
      setSaveNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan rancangan SHA.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setSaving(true);
    setSaveNotice(null);
    try {
      const res = await fetch('/api/sha/reset', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mereset rancangan SHA.');
      }
      setSha(data as ShaData);
      setEditClausesMode(false);
      setSaveNotice({
        type: 'ok',
        text: 'Rancangan SHA dikembalikan ke naskah dasar 15 Pasal proyek WTE 300 TPD.',
      });
    } catch (err) {
      setSaveNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mereset rancangan SHA.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadDocx = async () => {
    setExportingDocx(true);
    try {
      await exportShaDOCX(config, sha);
    } finally {
      setExportingDocx(false);
    }
  };

  const updateParty = (
    partyId: ShaPartyIdentity['partyId'],
    patch: Partial<ShaPartyIdentity>
  ) => {
    setSha((prev) => ({
      ...prev,
      parties: prev.parties.map((p) => (p.partyId === partyId ? { ...p, ...patch } : p)),
    }));
  };

  const updateClause = (
    articleNumber: number,
    patch: { reviewFlag?: ShaReviewFlag; legalReviewNote?: string }
  ) => {
    setSha((prev) => ({
      ...prev,
      clauses: prev.clauses.map((c) =>
        c.articleNumber === articleNumber ? { ...c, ...patch } : c
      ),
    }));
  };

  return (
    <div className="bg-slate-100 min-h-screen">
      {/* Executive Header & Action Toolbar */}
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
                Cetak Draft SHA
              </button>
              <button
                type="button"
                onClick={() => exportShaPDF(config, sha)}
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
            PERJANJIAN DEFINITIF PEMEGANG SAHAM SPV <span aria-hidden="true">·</span>{' '}
            {config.company.companyName}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            SHAREHOLDERS AGREEMENT (SHA) – PERJANJIAN PEMEGANG SAHAM
          </h1>

          {/* Document Status & Save Toolbar */}
          <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-slate-400 font-medium">Status Rancangan SHA:</span>
              <div className="flex items-center gap-1 p-1 bg-white/10 rounded-lg">
                {SHA_STATUS_OPTIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSha((prev) => ({ ...prev, status: st }))}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      sha.status === st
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
                onClick={() => persistSha(sha)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-navy-900 hover:bg-slate-100 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Menyimpan...' : 'Simpan Draft SHA'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Formal Legal Document Container */}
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
            Memuat rancangan Shareholders Agreement dari server...
          </div>
        )}

        <article className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-sm">
          {/* Formal Masthead & Consistency Verification */}
          <div className="p-6 sm:p-10 border-b border-slate-200 bg-slate-50/70">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  {sha.spvName} · Proyek WTE {formatNumberID(config.operations.capacityTpd, 0)} TPD
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-navy-900">
                  PERJANJIAN PEMEGANG SAHAM (SHAREHOLDERS AGREEMENT)
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Integrated Waste Management and Renewable Energy Project –{' '}
                  {formatNumberID(config.operations.capacityTpd, 0)} TPD (
                  {formatNumberID(config.operations.operatingDays, 0)} Hari Operasi/Tahun)
                </p>
              </div>

              <div className="text-left sm:text-right text-xs space-y-1 shrink-0">
                <p className="font-mono font-semibold text-navy-900">
                  No. Dokumen: {sha.documentNumber}
                </p>
                <p className="text-slate-600">Tanggal Rancangan: {sha.documentDate}</p>
                <p className="font-semibold text-emerald-700">Status: {sha.status}</p>
              </div>
            </div>

            {/* Alignment Banner: Term Sheet, Anggaran Dasar SPV, PKS Pemda */}
            <div className="mt-6 grid md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <p className="text-[11px] font-semibold text-emerald-700 mb-1">
                  1. Konsistensi Term Sheet
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Kepemilikan permanen SPV (Investor 62%, Developer 30%, BUMD 8%), pendanaan 4 tranche,
                  serta kebijakan dividen 60% dan laba ditahan 40%.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <p className="text-[11px] font-semibold text-navy-800 mb-1">
                  2. Anggaran Dasar SPV (UU PT)
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Selaras dengan UU No. 40/2007 tentang Perseroan Terbatas terkait Direksi, Dewan
                  Komisaris, RUPS, HMETD anti-dilusi, dan cadangan wajib Pasal 70.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <p className="text-[11px] font-semibold text-amber-800 mb-1">
                  3. Perjanjian Kerja Sama Pemda
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Pemisahan tegas Jasa Pelayanan Pemda (
                  {formatIDRExact(config.pricing.pemdaTransportFeePerTon)}/ton) dan Tipping Fee
                  Pengolahan ({formatIDRExact(config.pricing.tippingFeePerTon)}/ton).
                </p>
              </div>
            </div>

            {/* Legal Review / Negotiation Summary Notice */}
            <div className="mt-5 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
              <Scale className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-950 leading-relaxed space-y-1">
                <p className="font-bold">
                  Penandaan Klausul Negosiasi &amp; Pemeriksaan Hukum ({needsReviewCount} dari{' '}
                  {sha.clauses.length} Pasal Memerlukan Finalisasi Hukum/Negosiasi):
                </p>
                <p>
                  Seluruh pasal yang masih memerlukan negosiasi komersial antar pemegang saham atau
                  pemeriksaan konsultan hukum/Biro Hukum Pemda ditandai secara eksplisit pada setiap
                  pasal di bawah ini. Ketentuan final baru mengikat secara definitif setelah
                  penyelarasan dengan Anggaran Dasar SPV dan PKS Pemerintah Daerah.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-10 space-y-10">
            {/* Permanent Shareholding Structure Summary */}
            <section>
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    Struktur Kepemilikan Saham Permanen SPV
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-navy-900">
                    Komposisi Pemegang Saham &amp; Kebijakan Distribusi
                  </h3>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                  62% Investor · 30% Developer · 8% BUMD
                </span>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl border border-emerald-200 bg-emerald-50/40">
                  <p className="text-xs font-semibold text-emerald-800">Investor</p>
                  <p className="font-display text-3xl font-extrabold text-navy-900 tabular-nums mt-1">
                    62%
                  </p>
                  <p className="text-xs text-slate-600 mt-1.5">
                    Saham Permanen · Pemegang saham mayoritas &amp; penyedia pendanaan utama proyek.
                  </p>
                </div>
                <div className="p-5 rounded-xl border border-amber-200 bg-amber-50/40">
                  <p className="text-xs font-semibold text-amber-900">
                    Developer ({config.company.companyName})
                  </p>
                  <p className="font-display text-3xl font-extrabold text-navy-900 tabular-nums mt-1">
                    30%
                  </p>
                  <p className="text-xs text-slate-600 mt-1.5">
                    Saham Permanen · Pengembang proyek, teknologi WTE, persiapan konstruksi &amp;
                    komersial.
                  </p>
                </div>
                <div className="p-5 rounded-xl border border-sky-200 bg-sky-50/40">
                  <p className="text-xs font-semibold text-sky-900">BUMD / Mitra Pemda</p>
                  <p className="font-display text-3xl font-extrabold text-navy-900 tabular-nums mt-1">
                    8%
                  </p>
                  <p className="text-xs text-slate-600 mt-1.5">
                    Saham Permanen · Mitra strategis Pemerintah Daerah &amp; pengawasan layanan publik.
                  </p>
                </div>
              </div>
            </section>

            {/* 15 Articles Navigation, Filter & Drafting Controls */}
            <section className="pt-8 border-t border-slate-200 space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    Naskah Rancangan Perjanjian Pemegang Saham (15 Pasal Pokok)
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-navy-900">
                    Pokok-Pokok Ketentuan SHA (Pasal 1 s.d. Pasal 15)
                  </h3>
                </div>

                <div className="no-print flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs">
                    <button
                      type="button"
                      onClick={() => setClauseFilter('all')}
                      className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                        clauseFilter === 'all'
                          ? 'bg-navy-900 text-white'
                          : 'text-slate-600 hover:text-navy-900'
                      }`}
                    >
                      Semua ({sha.clauses.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setClauseFilter('needs_review')}
                      className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                        clauseFilter === 'needs_review'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-600 hover:text-navy-900'
                      }`}
                    >
                      Perlu Negosiasi / Review ({needsReviewCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setClauseFilter('aligned')}
                      className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                        clauseFilter === 'aligned'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 hover:text-navy-900'
                      }`}
                    >
                      Selaras Term Sheet ({alignedCount})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditClausesMode((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-navy-900 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-emerald-600" />
                    {editClausesMode ? 'Selesai Edit Catatan Hukum' : 'Edit Status & Catatan Pasal'}
                  </button>
                </div>
              </div>

              {/* Quick Table of Contents (Pasal 1 - 15) */}
              <div className="no-print p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500 mb-2.5">
                  Indeks Cepat Pasal 1 – 15:
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                  {sha.clauses.map((c) => (
                    <a
                      key={c.articleNumber}
                      href={`#sha-pasal-${c.articleNumber}`}
                      onClick={() => setClauseFilter('all')}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-navy-700 text-navy-900"
                    >
                      <span className="truncate font-medium">
                        Pasal {c.articleNumber}. {c.title}
                      </span>
                      <span
                        className={`shrink-0 text-[10px] font-bold ${
                          c.reviewFlag === 'Selaras Term Sheet'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {c.reviewFlag === 'Selaras Term Sheet' ? 'Selaras' : 'Review'}
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              {/* Full Clauses List */}
              <div className="space-y-5">
                {visibleClauses.map((clause) => {
                  const isAligned = clause.reviewFlag === 'Selaras Term Sheet';
                  return (
                    <div
                      key={clause.articleNumber}
                      id={`sha-pasal-${clause.articleNumber}`}
                      className={`p-5 sm:p-6 rounded-xl border ${
                        isAligned
                          ? 'border-slate-200 bg-white'
                          : 'border-amber-300 bg-amber-50/20'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-200">
                        <div>
                          <p className="text-[11px] font-mono font-semibold text-slate-500">
                            Referensi Konsistensi: {clause.consistencyRef}
                          </p>
                          <h4 className="font-display text-base sm:text-lg font-bold text-navy-900 mt-0.5">
                            Pasal {clause.articleNumber} — {clause.title}
                          </h4>
                        </div>

                        <div className="shrink-0">
                          {editClausesMode ? (
                            <select
                              value={clause.reviewFlag}
                              onChange={(e) =>
                                updateClause(clause.articleNumber, {
                                  reviewFlag: e.target.value as ShaReviewFlag,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-navy-900"
                            >
                              {REVIEW_FLAG_OPTIONS.map((flag) => (
                                <option key={flag} value={flag}>
                                  {flag}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                                isAligned ? 'text-emerald-700' : 'text-amber-800'
                              }`}
                            >
                              {isAligned ? (
                                <ShieldCheck className="h-4 w-4 shrink-0" />
                              ) : (
                                <AlertTriangle className="h-4 w-4 shrink-0" />
                              )}
                              {clause.reviewFlag}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Legal Review / Negotiation Flag Box */}
                      <div
                        className={`mt-3 p-3.5 rounded-lg border text-xs leading-relaxed ${
                          isAligned
                            ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
                            : 'bg-amber-50 border-amber-200 text-amber-950'
                        }`}
                      >
                        <span className="font-bold block mb-1">
                          {isAligned
                            ? 'Status Penyelarasan Dokumen:'
                            : 'Penandaan Negosiasi / Pemeriksaan Hukum:'}
                        </span>
                        {editClausesMode ? (
                          <textarea
                            rows={2}
                            value={clause.legalReviewNote}
                            onChange={(e) =>
                              updateClause(clause.articleNumber, {
                                legalReviewNote: e.target.value,
                              })
                            }
                            className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs text-slate-800"
                          />
                        ) : (
                          <span>{clause.legalReviewNote}</span>
                        )}
                      </div>

                      {/* Clause Paragraphs */}
                      <div className="mt-4 space-y-2.5 text-sm text-slate-800 leading-relaxed">
                        {clause.paragraphs.map((para, idx) => (
                          <p key={`${clause.articleNumber}-${idx}`}>{para}</p>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Identitas Lengkap & Tanda Tangan Para Pemegang Saham */}
            <section className="pt-8 border-t border-slate-200">
              <div className="mb-5">
                <p className="text-xs font-semibold text-emerald-700">
                  Komparisi Identitas &amp; Halaman Pengesahan
                </p>
                <h3 className="font-display text-lg sm:text-xl font-bold text-navy-900">
                  Identitas Para Pemegang Saham &amp; Kolom Tanda Tangan
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Lengkapi identitas hukum resmi (Entitas, NIB/Akta/Perda, Domisili) dan pejabat
                  berwenang masing-masing pihak (Investor 62%, Developer 30%, BUMD 8%) sebelum ekspor
                  PDF atau DOCX.
                </p>
              </div>

              <div className="grid lg:grid-cols-3 gap-5">
                {sha.parties.map((party) => (
                  <div
                    key={party.partyId}
                    className="p-5 rounded-xl border border-slate-300 bg-slate-50/40 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div>
                        <p className="text-[11px] font-mono font-bold text-emerald-700">
                          Kepemilikan Permanen SPV: {party.sharePercent}%
                        </p>
                        <h4 className="font-display font-bold text-sm text-navy-900 mt-0.5">
                          {party.partyLabel}
                        </h4>
                      </div>

                      <label className="block">
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Status Pihak
                        </span>
                        <select
                          value={party.approvalStatus}
                          onChange={(e) =>
                            updateParty(party.partyId, {
                              approvalStatus: e.target.value as ShaPartyIdentity['approvalStatus'],
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-navy-900"
                        >
                          <option value="Menunggu Tinjauan">Menunggu Tinjauan</option>
                          <option value="Dalam Negosiasi">Dalam Negosiasi</option>
                          <option value="Disetujui Secara Prinsip">Disetujui Secara Prinsip</option>
                          <option value="Ditandatangani">Ditandatangani</option>
                        </select>
                      </label>

                      <label className="block">
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Nama Badan Hukum / Instansi
                        </span>
                        <input
                          type="text"
                          value={party.entityName}
                          onChange={(e) =>
                            updateParty(party.partyId, { entityName: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-navy-900"
                        />
                      </label>

                      <label className="block">
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Dasar Hukum / Akta / NIB / Perda
                        </span>
                        <input
                          type="text"
                          value={party.legalBasisOrRegNumber}
                          onChange={(e) =>
                            updateParty(party.partyId, { legalBasisOrRegNumber: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
                        />
                      </label>

                      <label className="block">
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Alamat Domisili Resmi
                        </span>
                        <input
                          type="text"
                          value={party.domicileAddress}
                          onChange={(e) =>
                            updateParty(party.partyId, { domicileAddress: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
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
                            updateParty(party.partyId, { signatoryName: e.target.value })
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
                              updateParty(party.partyId, { signatoryTitle: e.target.value })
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
                              updateParty(party.partyId, { signedDate: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-navy-900"
                          />
                        </label>
                      </div>

                      <label className="block">
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Catatan Legal / Negosiasi Pihak
                        </span>
                        <textarea
                          rows={2}
                          value={party.remarks}
                          onChange={(e) => updateParty(party.partyId, { remarks: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
                        />
                      </label>
                    </div>

                    {/* Signature Line Box */}
                    <div className="pt-4 border-t border-dashed border-slate-300">
                      <div className="h-16 rounded-lg border border-slate-200 bg-white flex items-end justify-between px-3 py-2">
                        <span className="text-[10px] text-slate-400">
                          Tanda Tangan, Stempel &amp; Meterai
                        </span>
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

import { ArrowLeft, FileDown, FileSpreadsheet, Printer, ShieldAlert } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { COOPERATION_PARTIES, RISK_MITIGATION_MATRIX } from '../data/defaultProjectData';
import type { ComputedFinancials, ProjectConfig } from '../types/project';
import { exportFinancialsExcel, exportProposalPDF } from '../utils/exporters';
import {
  formatIDRExact,
  formatIDRMiliar,
  formatNumberID,
  formatPercent,
} from '../utils/financialEngine';

interface InvestorPresentationViewProps {
  config: ProjectConfig;
  financials: ComputedFinancials;
  onBackToPortal: () => void;
  onRequestPartnership: () => void;
}

export function InvestorPresentationView({
  config,
  financials,
  onBackToPortal,
  onRequestPartnership,
}: InvestorPresentationViewProps) {
  const cfData = financials.cashflowRows.map((row) => ({
    year: `T${row.year}`,
    cumMiliar: Number((row.cumulativeCashflow / 1_000_000_000).toFixed(2)),
    netMiliar: Number((row.netCashflow / 1_000_000_000).toFixed(2)),
  }));

  return (
    <div className="bg-slate-50 min-h-screen">
      {/* Executive Deck Header */}
      <div className="bg-[#06101E] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6 no-print">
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
                onClick={() => exportFinancialsExcel(config, financials, 'Foresyndo_WTE_Investor_Data')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                Export Financial Model (Excel)
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                Print Deck
              </button>
              <button
                type="button"
                onClick={() => exportProposalPDF(config, financials, 'investor')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                Download Investor Presentation
              </button>
            </div>
          </div>

          <p className="text-xs font-semibold text-emerald-300 mb-2">
            EXECUTIVE INVESTOR PRESENTATION <span aria-hidden="true">·</span> {config.company.companyName}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            {config.company.projectName}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-2 max-w-3xl">
            Ringkasan eksekutif kelayakan investasi proyek Waste-to-Energy 300 TPD untuk investor
            nasional, investor internasional, dan mitra Pemerintah Daerah.
          </p>
        </div>
      </div>

      {/* Presentation Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {/* 1. Investment Summary & 2. Project Economics */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 sm:p-8 rounded-2xl bg-white border border-slate-200">
            <p className="text-xs font-semibold text-emerald-700 mb-1">01. Investment Summary</p>
            <h2 className="font-display text-xl font-bold text-navy-900 mb-4">
              Profil Kebutuhan Modal &amp; Skala Operasi
            </h2>
            <dl className="divide-y divide-slate-200 text-sm">
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-slate-600">Kapasitas Pengolahan</dt>
                <dd className="font-semibold text-navy-900 tabular-nums">
                  {formatNumberID(financials.annualWasteTon / config.operations.operatingDays, 0)} TPD ({formatNumberID(financials.annualWasteTon, 0)} ton/thn)
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-slate-600">Total CAPEX (+Contingency 10%)</dt>
                <dd className="font-semibold text-navy-900 tabular-nums">{formatIDRMiliar(financials.totalCapex)}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-slate-600">Modal Kerja (12 Bulan)</dt>
                <dd className="font-semibold text-navy-900 tabular-nums">{formatIDRMiliar(financials.workingCapital)}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="font-bold text-navy-900">Total Investment Requirement</dt>
                <dd className="font-bold text-emerald-700 tabular-nums">{formatIDRMiliar(financials.totalInvestment)}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-slate-600">Horizon Proyeksi</dt>
                <dd className="font-semibold text-navy-900 tabular-nums">{config.operations.projectionYears} Tahun</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-navy-900 text-white border border-navy-800">
            <p className="text-xs font-semibold text-emerald-300 mb-1">02. Project Economics &amp; IRR / NPV</p>
            <h2 className="font-display text-xl font-bold text-white mb-6">
              Indikator Pengembalian Investasi Proyek
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <p className="text-xs text-slate-400">Annual Revenue</p>
                <p className="font-display text-xl font-bold text-emerald-300 tabular-nums mt-1">
                  {formatIDRMiliar(financials.totalRevenue)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <p className="text-xs text-slate-400">Annual OPEX</p>
                <p className="font-display text-xl font-bold text-white tabular-nums mt-1">
                  {formatIDRMiliar(financials.totalOpex)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <p className="text-xs text-slate-400">Operating Cash Surplus</p>
                <p className="font-display text-xl font-bold text-emerald-300 tabular-nums mt-1">
                  {formatIDRMiliar(financials.operatingCashSurplus)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <p className="text-xs text-slate-400">IRR (20 Tahun)</p>
                <p className="font-display text-2xl font-extrabold text-amber-300 tabular-nums mt-1">
                  {formatPercent(financials.irrPercent)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <p className="text-xs text-slate-400">NPV (Discount 10%)</p>
                <p className="font-display text-xl font-bold text-amber-300 tabular-nums mt-1">
                  {formatIDRMiliar(financials.npv10Percent)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <p className="text-xs text-slate-400">NPV (Discount 12%)</p>
                <p className="font-display text-xl font-bold text-amber-300 tabular-nums mt-1">
                  {formatIDRMiliar(financials.npv12Percent)}
                </p>
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-white/10 grid grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-400">Simple Cash ROI: </span>
                <strong className="text-white tabular-nums">{formatPercent(financials.simpleCashRoiPercent)}</strong>
              </div>
              <div>
                <span className="text-slate-400">Simple Payback: </span>
                <strong className="text-white tabular-nums">{formatNumberID(financials.simplePaybackYears, 2)} Tahun</strong>
              </div>
              <div>
                <span className="text-slate-400">Operating BEP: </span>
                <strong className="text-white tabular-nums">{formatNumberID(financials.operatingBepTpd, 2)} TPD</strong>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Revenue Streams & 4. CAPEX + 5. Operating Costs */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-white border border-slate-200">
            <p className="text-xs font-semibold text-emerald-700 mb-1">03. Revenue Streams</p>
            <h3 className="font-display text-lg font-bold text-navy-900 mb-4">
              Sumber Pendapatan Tahunan (Tarif Pemda &amp; Tipping Fee Terpisah)
            </h3>
            <table className="w-full text-xs sm:text-sm">
              <tbody className="divide-y divide-slate-200">
                {financials.revenueItems.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3 font-medium text-navy-900">{item.label}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatIDRExact(item.amount)}
                    </td>
                  </tr>
                ))}
                <tr className="font-bold bg-slate-50">
                  <td className="py-3 px-2 text-navy-900">TOTAL PENDAPATAN TAHUNAN</td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                    {formatIDRExact(financials.totalRevenue)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-white border border-slate-200">
              <p className="text-xs font-semibold text-emerald-700 mb-1">04. Capital Expenditure</p>
              <h3 className="font-display text-lg font-bold text-navy-900 mb-3">
                Alokasi CAPEX &amp; Modal Kerja
              </h3>
              <table className="w-full text-xs sm:text-sm">
                <tbody className="divide-y divide-slate-200">
                  {financials.capexItems.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 pr-3 text-slate-700">{c.label}</td>
                      <td className="py-2 text-right font-mono tabular-nums font-medium text-navy-900 whitespace-nowrap">
                        {formatIDRExact(c.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-slate-50">
                    <td className="py-2.5 px-2 text-navy-900">TOTAL INVESTASI</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-navy-900 whitespace-nowrap">
                      {formatIDRExact(financials.totalInvestment)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-slate-200">
              <p className="text-xs font-semibold text-emerald-700 mb-1">05. Operating Costs</p>
              <h3 className="font-display text-lg font-bold text-navy-900 mb-3">
                Ringkasan OPEX Tahunan ({formatIDRExact(financials.totalOpex)})
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {financials.opexItems.map((o) => (
                  <div key={o.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-600 truncate">{o.label}</p>
                    <p className="font-mono font-semibold text-navy-900 tabular-nums mt-0.5">
                      {formatIDRExact(o.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 6. Cashflow 20 Years */}
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold text-emerald-700 mb-1">06. Cashflow 20 Years</p>
              <h3 className="font-display text-xl font-bold text-navy-900">
                Trajektori Cumulative Cashflow Tahun 0–20 (Miliar Rp)
              </h3>
            </div>
            <p className="text-xs text-slate-600 tabular-nums">
              Akumulasi Akhir Tahun 20:{' '}
              <strong className="text-emerald-700">
                {formatIDRMiliar(
                  financials.cashflowRows[financials.cashflowRows.length - 1]?.cumulativeCashflow ?? 0
                )}
              </strong>
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cfData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="invDeckCum" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  formatter={(v: unknown) => `Rp${formatNumberID(Number(v), 2)} Miliar`}
                  contentStyle={{
                    backgroundColor: '#0B192C',
                    borderColor: '#1E3A63',
                    borderRadius: '8px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="cumMiliar"
                  name="Cumulative Cashflow (Miliar Rp)"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#invDeckCum)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 7. Risk Management & 8. Partnership Structure */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-white border border-slate-200">
            <div className="flex items-center gap-2 text-amber-700 text-xs font-semibold mb-1">
              <ShieldAlert className="h-4 w-4" />
              <span>07. Risk Management</span>
            </div>
            <h3 className="font-display text-xl font-bold text-navy-900 mb-4">
              Matriks Identifikasi Risiko &amp; Strategi Mitigasi
            </h3>
            <div className="divide-y divide-slate-200">
              {RISK_MITIGATION_MATRIX.map((r) => (
                <div key={r.risk} className="py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <p className="font-semibold text-sm text-navy-900">{r.risk}</p>
                    <span className="text-xs text-slate-500">
                      Dampak: {r.impact} · {r.classification}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{r.mitigation}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-emerald-700 mb-1">08. Partnership Structure</p>
              <h3 className="font-display text-xl font-bold text-navy-900 mb-4">
                Tata Kelola SPV Multi-Pihak
              </h3>
              <div className="space-y-3">
                {COOPERATION_PARTIES.map((p) => (
                  <div key={p.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="font-display font-bold text-xs text-navy-900">{p.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{p.responsibilities[0]}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200 no-print">
              <button
                type="button"
                onClick={onRequestPartnership}
                className="w-full py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Jadwalkan Paparan &amp; Request Partnership
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

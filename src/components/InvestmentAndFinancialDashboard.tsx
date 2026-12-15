import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Download,
  FileSpreadsheet,
  FileText,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ComputedFinancials, ProjectConfig, SimulatorOverrides } from '../types/project';
import { exportFinancialsExcel, exportProposalPDF } from '../utils/exporters';
import {
  computeProjectFinancials,
  createDefaultSimulatorOverrides,
  formatIDRExact,
  formatIDRMiliar,
  formatNumberID,
  formatPercent,
} from '../utils/financialEngine';

interface InvestmentAndFinancialDashboardProps {
  config: ProjectConfig;
  baseFinancials: ComputedFinancials;
}

const CHART_PALETTE = [
  '#0B192C',
  '#059669',
  '#C59B27',
  '#0284C7',
  '#1E3A63',
  '#10B981',
  '#64748B',
  '#D97706',
];

type OpexFilter = 'Semua' | 'Operasional Pabrik' | 'Operasional Armada';
type CashflowFilter = 'all' | 'early' | 'steady' | 'final';

export function InvestmentAndFinancialDashboard({
  config,
  baseFinancials,
}: InvestmentAndFinancialDashboardProps) {
  const [opexFilter, setOpexFilter] = useState<OpexFilter>('Semua');
  const [cashflowFilter, setCashflowFilter] = useState<CashflowFilter>('all');

  // Simulator draft & active simulation state
  const defaultSim = useMemo(() => createDefaultSimulatorOverrides(config), [config]);
  const [simDraft, setSimDraft] = useState<SimulatorOverrides>(defaultSim);
  const [simApplied, setSimApplied] = useState<SimulatorOverrides>(defaultSim);
  const [isSimulated, setIsSimulated] = useState(false);

  // Sync simulator baseline if admin updates config while not customized
  const activeSim = isSimulated ? simApplied : defaultSim;
  const activeFinancials = useMemo(
    () => (isSimulated ? computeProjectFinancials(config, activeSim) : baseFinancials),
    [config, activeSim, baseFinancials, isSimulated]
  );

  // Live preview KPIs as user edits inputs directly in simulator
  const liveSimFinancials = useMemo(
    () => computeProjectFinancials(config, simDraft),
    [config, simDraft]
  );

  const handleRunSimulate = () => {
    setSimApplied({ ...simDraft });
    setIsSimulated(true);
  };

  const handleResetSimulator = () => {
    const fresh = createDefaultSimulatorOverrides(config);
    setSimDraft(fresh);
    setSimApplied(fresh);
    setIsSimulated(false);
  };

  const handleDraftChange = <K extends keyof SimulatorOverrides>(
    key: K,
    value: SimulatorOverrides[K]
  ) => {
    setSimDraft((prev) => {
      const next = { ...prev, [key]: value };
      setSimApplied(next);
      setIsSimulated(true);
      return next;
    });
  };

  const filteredOpex = activeFinancials.opexItems.filter((item) =>
    opexFilter === 'Semua' ? true : item.category === opexFilter
  );

  const filteredCashflow = activeFinancials.cashflowRows.filter((row) => {
    if (cashflowFilter === 'early') return row.year <= 5;
    if (cashflowFilter === 'steady') return row.year >= 6 && row.year <= 19;
    if (cashflowFilter === 'final') return row.year === 20;
    return true;
  });

  // Chart Datasets
  const investmentDonutData = activeFinancials.capexItems.map((item, idx) => ({
    name: item.label,
    value: Number((item.amount / 1_000_000_000).toFixed(2)),
    raw: item.amount,
    color: CHART_PALETTE[idx % CHART_PALETTE.length],
  }));

  const revenueDonutData = activeFinancials.revenueItems.map((item, idx) => ({
    name: item.label,
    value: Number((item.amount / 1_000_000_000).toFixed(2)),
    raw: item.amount,
    color: CHART_PALETTE[idx % CHART_PALETTE.length],
  }));

  const revVsOpexData = [
    {
      name: 'Tahun 1 (70% / 90%)',
      Revenue: Number(((activeFinancials.totalRevenue * config.cashflowRules.year1RevenueFactor) / 1_000_000_000).toFixed(2)),
      OPEX: Number(((activeFinancials.totalOpex * config.cashflowRules.year1OpexFactor) / 1_000_000_000).toFixed(2)),
      Surplus: Number(
        (
          (activeFinancials.totalRevenue * config.cashflowRules.year1RevenueFactor -
            activeFinancials.totalOpex * config.cashflowRules.year1OpexFactor) /
          1_000_000_000
        ).toFixed(2)
      ),
    },
    {
      name: 'Tahun Normal (100%)',
      Revenue: Number((activeFinancials.totalRevenue / 1_000_000_000).toFixed(2)),
      OPEX: Number((activeFinancials.totalOpex / 1_000_000_000).toFixed(2)),
      Surplus: Number((activeFinancials.operatingCashSurplus / 1_000_000_000).toFixed(2)),
    },
    {
      name: `Tahun ${config.operations.projectionYears} (+Modal Kerja)`,
      Revenue: Number((activeFinancials.totalRevenue / 1_000_000_000).toFixed(2)),
      OPEX: Number((activeFinancials.totalOpex / 1_000_000_000).toFixed(2)),
      Surplus: Number(
        (
          (activeFinancials.operatingCashSurplus +
            (config.cashflowRules.returnWorkingCapitalFinalYear ? activeFinancials.workingCapital : 0)) /
          1_000_000_000
        ).toFixed(2)
      ),
    },
  ];

  const cashflowChartData = activeFinancials.cashflowRows.map((row) => ({
    year: `T${row.year}`,
    netMiliar: Number((row.netCashflow / 1_000_000_000).toFixed(2)),
    cumMiliar: Number((row.cumulativeCashflow / 1_000_000_000).toFixed(2)),
    opMiliar: Number((row.operatingCashflow / 1_000_000_000).toFixed(2)),
  }));

  const pemdaTransportItem = activeFinancials.revenueItems.find((r) => r.id === 'pemda_transport');
  const tippingFeeItem = activeFinancials.revenueItems.find((r) => r.id === 'tipping_fee');

  return (
    <>
      {/* 5. INVESTMENT OVERVIEW, REVENUE & OPEX */}
      <section id="investasi" className="py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {/* CAPEX & Investment Composition */}
          <div>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-2">
                  04. Struktur Investasi <span aria-hidden="true">·</span> Data Dasar
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                  Capital Expenditure (CAPEX) & Kebutuhan Pendanaan
                </h2>
              </div>
              <p className="text-sm font-semibold text-navy-900 tabular-nums">
                Total Kebutuhan Dana: {formatIDRExact(activeFinancials.totalInvestment)}
              </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-navy-900 text-white text-xs">
                      <tr>
                        <th className="text-left font-semibold px-5 py-3.5">Komponen Investasi</th>
                        <th className="text-right font-semibold px-5 py-3.5">Nilai (Rp)</th>
                        <th className="text-right font-semibold px-5 py-3.5">Porsi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeFinancials.capexItems.slice(0, 4).map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3.5 font-medium text-navy-900">{item.label}</td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                            {formatIDRExact(item.amount)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-600">
                            {formatPercent(item.sharePercent)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-semibold">
                        <td className="px-5 py-3 text-navy-900">Subtotal CAPEX</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-navy-900 whitespace-nowrap">
                          {formatIDRExact(activeFinancials.capexSubtotal)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                          {formatPercent(
                            activeFinancials.totalInvestment > 0
                              ? (activeFinancials.capexSubtotal / activeFinancials.totalInvestment) * 100
                              : 0
                          )}
                        </td>
                      </tr>
                      {activeFinancials.capexItems.slice(4, 5).map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3.5 font-medium text-navy-900">{item.label}</td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                            {formatIDRExact(item.amount)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-600">
                            {formatPercent(item.sharePercent)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-slate-100/80 font-semibold">
                        <td className="px-5 py-3.5 text-navy-900">Total CAPEX</td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-navy-900 whitespace-nowrap">
                          {formatIDRExact(activeFinancials.totalCapex)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {formatPercent(
                            activeFinancials.totalInvestment > 0
                              ? (activeFinancials.totalCapex / activeFinancials.totalInvestment) * 100
                              : 0
                          )}
                        </td>
                      </tr>
                      {activeFinancials.capexItems.slice(5).map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3.5 font-medium text-navy-900">{item.label}</td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                            {formatIDRExact(item.amount)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-600">
                            {formatPercent(item.sharePercent)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-navy-900 text-white font-bold">
                        <td className="px-5 py-4">TOTAL KEBUTUHAN DANA</td>
                        <td className="px-5 py-4 text-right font-mono tabular-nums text-emerald-300 whitespace-nowrap">
                          {formatIDRExact(activeFinancials.totalInvestment)}
                        </td>
                        <td className="px-5 py-4 text-right font-mono tabular-nums">100,00%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Donut Chart: Investment Composition */}
              <div className="lg:col-span-5 border border-slate-200 rounded-xl p-6 bg-slate-50/60 flex flex-col">
                <div className="mb-3">
                  <h3 className="font-display font-semibold text-navy-900 text-base">
                    Komposisi Investasi (Miliar Rp)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Proporsi alokasi belanja modal (CAPEX) dan modal kerja 12 bulan.
                  </p>
                </div>
                <div className="flex-1 min-h-[290px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={investmentDonutData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={62}
                        outerRadius={98}
                        paddingAngle={2}
                      >
                        {investmentDonutData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown) => [`Rp${formatNumberID(Number(val), 2)} Miliar`, 'Alokasi']}
                        contentStyle={{
                          backgroundColor: '#0B192C',
                          borderColor: '#1E3A63',
                          borderRadius: '8px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                      />
                      <Legend
                        verticalAlign="bottom"
                        wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* REVENUE DASHBOARD (Strictly Separating Pemda Transport & Tipping Fee) */}
          <div className="pt-12 border-t border-slate-200">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-2">
                  05. Revenue Dashboard <span aria-hidden="true">·</span> Asumsi Simulasi & Data Kontraktual
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                  Proyeksi Pendapatan Tahunan
                </h2>
              </div>
              <p className="text-sm font-semibold text-emerald-700 tabular-nums">
                Total Revenue: {formatIDRExact(activeFinancials.totalRevenue)} / tahun
              </p>
            </div>

            {/* Explicit Separation Notice */}
            <div className="grid md:grid-cols-2 gap-4 mb-8">
              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50">
                <p className="text-xs font-semibold text-navy-800 mb-1">
                  Pos Pendapatan Terpisah 01 <span aria-hidden="true">·</span> Data Kontraktual
                </p>
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-display font-bold text-navy-900 text-base">
                    Jasa Angkut Pemda
                  </h3>
                  <span className="font-mono font-bold text-lg text-navy-900 tabular-nums">
                    {formatIDRExact(pemdaTransportItem?.unitPrice ?? 230000)}/ton
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Pendapatan layanan pengangkutan armada 40 unit compactor truck sebesar{' '}
                  <strong className="font-mono tabular-nums">
                    {formatIDRExact(pemdaTransportItem?.amount ?? 22770000000)}
                  </strong>{' '}
                  per tahun. Dipisahkan dari tarif tipping fee pengolahan.
                </p>
              </div>

              <div className="p-5 rounded-xl border border-emerald-200 bg-emerald-50/60">
                <p className="text-xs font-semibold text-emerald-800 mb-1">
                  Pos Pendapatan Terpisah 02 <span aria-hidden="true">·</span> Data Kontraktual
                </p>
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-display font-bold text-navy-900 text-base">
                    Tipping Fee Pengolahan
                  </h3>
                  <span className="font-mono font-bold text-lg text-emerald-700 tabular-nums">
                    {formatIDRExact(tippingFeeItem?.unitPrice ?? 600000)}/ton
                  </span>
                </div>
                <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">
                  Pendapatan layanan pengolahan sampah di fasilitas WTE sebesar{' '}
                  <strong className="font-mono tabular-nums">
                    {formatIDRExact(tippingFeeItem?.amount ?? 59400000000)}
                  </strong>{' '}
                  per tahun. Tidak digabung dengan tarif jasa angkut Pemda.
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-navy-900 text-white text-xs">
                    <tr>
                      <th className="text-left font-semibold px-5 py-3.5">Sumber Pendapatan</th>
                      <th className="text-left font-semibold px-5 py-3.5">Kategori</th>
                      <th className="text-right font-semibold px-5 py-3.5">Volume</th>
                      <th className="text-right font-semibold px-5 py-3.5">Tarif / Harga Satuan</th>
                      <th className="text-right font-semibold px-5 py-3.5">Pendapatan Tahunan</th>
                      <th className="text-left font-semibold px-5 py-3.5">Status Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeFinancials.revenueItems.map((rev) => (
                      <tr key={rev.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3.5 font-semibold text-navy-900">{rev.label}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">{rev.category}</td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {rev.volumeLabel}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatIDRExact(rev.unitPrice)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums text-navy-900 whitespace-nowrap">
                          {formatIDRExact(rev.amount)}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {rev.classification}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-navy-900 text-white font-bold">
                      <td colSpan={4} className="px-5 py-4">
                        TOTAL PENDAPATAN TAHUNAN (NORMAL)
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums text-emerald-300 whitespace-nowrap">
                        {formatIDRExact(activeFinancials.totalRevenue)}
                      </td>
                      <td className="px-5 py-4 text-xs font-normal text-slate-300">100,00%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* OPERATING EXPENDITURE (OPEX) */}
          <div className="pt-12 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-2">
                  06. Operating Expenditure <span aria-hidden="true">·</span> Data Dasar
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                  Rincian Biaya Operasional Tahunan (OPEX)
                </h2>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
                {(['Semua', 'Operasional Pabrik', 'Operasional Armada'] as OpexFilter[]).map(
                  (tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setOpexFilter(tab)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        opexFilter === tab
                          ? 'bg-white text-navy-900 shadow-sm'
                          : 'text-slate-600 hover:text-navy-900'
                      }`}
                    >
                      {tab}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-navy-900 text-white text-xs">
                    <tr>
                      <th className="text-left font-semibold px-5 py-3.5">Komponen Biaya Operasional</th>
                      <th className="text-left font-semibold px-5 py-3.5">Kategori</th>
                      <th className="text-right font-semibold px-5 py-3.5">Biaya Tahunan (Rp)</th>
                      <th className="text-right font-semibold px-5 py-3.5">Porsi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredOpex.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3.5 font-medium text-navy-900">{item.label}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">{item.category}</td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {formatIDRExact(item.amount)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-600">
                          {formatPercent(item.sharePercent)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-100 font-bold">
                      <td colSpan={2} className="px-5 py-4 text-navy-900">
                        {opexFilter === 'Semua'
                          ? 'TOTAL OPEX TAHUNAN'
                          : `SUBTOTAL ${opexFilter.toUpperCase()}`}
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums text-navy-900 whitespace-nowrap">
                        {formatIDRExact(filteredOpex.reduce((sum, i) => sum + i.amount, 0))}
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums text-navy-900">
                        {formatPercent(filteredOpex.reduce((sum, i) => sum + i.sharePercent, 0))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FINANCIAL DASHBOARD + INTERACTIVE SIMULATOR + 20-YEAR CASHFLOW */}
      <section id="financial-dashboard" className="py-16 lg:py-24 bg-[#06101E] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-emerald-400 mb-2">
                07. Financial Dashboard <span aria-hidden="true">·</span>{' '}
                {isSimulated ? 'Mode Simulasi Aktif' : 'Data Dasar Proyek'}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight">
                Analisis Kelayakan Finansial & Proyeksi 20 Tahun
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isSimulated && (
                <button
                  type="button"
                  onClick={handleResetSimulator}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-400/40 bg-amber-500/10 text-amber-200 text-xs font-semibold hover:bg-amber-500/20 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Kembali ke Default
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  exportFinancialsExcel(
                    config,
                    activeFinancials,
                    isSimulated ? 'Foresyndo_WTE_Simulasi' : 'Foresyndo_WTE_Base'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() =>
                  exportProposalPDF(config, activeFinancials, isSimulated ? 'simulator' : 'cashflow')
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                Export PDF
              </button>
            </div>
          </div>

          {/* 10 Financial KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <div className="p-5 rounded-xl bg-[#0B192C] border border-white/10">
              <p className="text-xs text-slate-400 mb-1">Total Investment</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums">
                {formatIDRMiliar(activeFinancials.totalInvestment)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">CAPEX + Modal Kerja</p>
            </div>

            <div className="p-5 rounded-xl bg-[#0B192C] border border-white/10">
              <p className="text-xs text-slate-400 mb-1">Annual Revenue</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-emerald-300 tabular-nums">
                {formatIDRMiliar(activeFinancials.totalRevenue)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Tahun Operasi 100%</p>
            </div>

            <div className="p-5 rounded-xl bg-[#0B192C] border border-white/10">
              <p className="text-xs text-slate-400 mb-1">Annual OPEX</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums">
                {formatIDRMiliar(activeFinancials.totalOpex)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Pabrik & Armada</p>
            </div>

            <div className="p-5 rounded-xl bg-[#0B192C] border border-emerald-500/30">
              <p className="text-xs text-emerald-300 mb-1">Operating Cash Surplus</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-emerald-300 tabular-nums">
                {formatIDRMiliar(activeFinancials.operatingCashSurplus)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Surplus Operasi / Tahun</p>
            </div>

            <div className="p-5 rounded-xl bg-[#0B192C] border border-white/10">
              <p className="text-xs text-slate-400 mb-1">Simple Cash ROI</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-amber-300 tabular-nums">
                {formatPercent(activeFinancials.simpleCashRoiPercent)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Imbal Hasil Tahunan</p>
            </div>

            <div className="p-5 rounded-xl bg-[#0B192C] border border-white/10">
              <p className="text-xs text-slate-400 mb-1">Simple Payback</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums">
                {formatNumberID(activeFinancials.simplePaybackYears, 2)} Tahun
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Periode Pengembalian</p>
            </div>

            <div className="p-5 rounded-xl bg-[#0B192C] border border-emerald-500/30">
              <p className="text-xs text-emerald-300 mb-1">IRR (20 Tahun)</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-emerald-300 tabular-nums">
                {formatPercent(activeFinancials.irrPercent)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Internal Rate of Return</p>
            </div>

            <div className="p-5 rounded-xl bg-[#0B192C] border border-white/10">
              <p className="text-xs text-slate-400 mb-1">NPV 10%</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-amber-300 tabular-nums">
                {formatIDRMiliar(activeFinancials.npv10Percent)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Discount Rate 10%</p>
            </div>

            <div className="p-5 rounded-xl bg-[#0B192C] border border-white/10">
              <p className="text-xs text-slate-400 mb-1">NPV 12%</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-amber-300 tabular-nums">
                {formatIDRMiliar(activeFinancials.npv12Percent)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Discount Rate 12%</p>
            </div>

            <div className="p-5 rounded-xl bg-[#0B192C] border border-white/10">
              <p className="text-xs text-slate-400 mb-1">Operating BEP</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums">
                {formatNumberID(activeFinancials.operatingBepTpd, 2)} ton/hari
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Titik Impas Operasi</p>
            </div>
          </div>

          {/* Interactive Financial Charts Grid */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Chart 1: Revenue vs OPEX & Operating Cash Surplus */}
            <div className="p-6 rounded-xl bg-[#0B192C] border border-white/10">
              <h3 className="font-display font-semibold text-base text-white mb-1">
                Revenue vs OPEX & Operating Cash Surplus (Miliar Rp)
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Perbandingan Tahun 1 (ramp-up 70%/90%), tahun operasi penuh, dan tahun akhir periode.
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revVsOpexData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#CBD5E1' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#CBD5E1' }} />
                    <Tooltip
                      formatter={(v: unknown) => `Rp${formatNumberID(Number(v), 2)} Miliar`}
                      contentStyle={{
                        backgroundColor: '#06101E',
                        borderColor: '#1E3A63',
                        borderRadius: '8px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="Revenue" fill="#10B981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="OPEX" fill="#64748B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Surplus" fill="#C59B27" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Revenue Composition Donut */}
            <div className="p-6 rounded-xl bg-[#0B192C] border border-white/10">
              <h3 className="font-display font-semibold text-base text-white mb-1">
                Komposisi Pendapatan Tahunan (Miliar Rp)
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Tipping fee (Rp600rb/ton) dan Jasa Angkut Pemda (Rp230rb/ton) ditampilkan terpisah.
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={revenueDonutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="44%"
                      innerRadius={52}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {revenueDonutData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: unknown) => `Rp${formatNumberID(Number(v), 2)} Miliar`}
                      contentStyle={{
                        backgroundColor: '#06101E',
                        borderColor: '#1E3A63',
                        borderRadius: '8px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '10.5px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 3: Cashflow 20 Tahun */}
            <div className="p-6 rounded-xl bg-[#0B192C] border border-white/10">
              <h3 className="font-display font-semibold text-base text-white mb-1">
                Proyeksi Net Cashflow Tahunan (Tahun 0–20, Miliar Rp)
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Mencakup investasi awal Tahun 0, ramp-up Tahun 1, dan pengembalian modal kerja Tahun 20.
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cashflowChartData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#CBD5E1' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#CBD5E1' }} />
                    <ReferenceLine y={0} stroke="#94A3B8" strokeDasharray="3 3" />
                    <Tooltip
                      formatter={(v: unknown) => `Rp${formatNumberID(Number(v), 2)} Miliar`}
                      contentStyle={{
                        backgroundColor: '#06101E',
                        borderColor: '#1E3A63',
                        borderRadius: '8px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="netMiliar" name="Net Cashflow (Miliar Rp)" radius={[3, 3, 0, 0]}>
                      {cashflowChartData.map((entry) => (
                        <Cell
                          key={entry.year}
                          fill={entry.netMiliar < 0 ? '#EF4444' : '#10B981'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 4: Cumulative Cashflow */}
            <div className="p-6 rounded-xl bg-[#0B192C] border border-white/10">
              <h3 className="font-display font-semibold text-base text-white mb-1">
                Kurva Cumulative Cashflow (Payback Trajectory, Miliar Rp)
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Titik perpotongan sumbu nol menandai pengembalian penuh dana investasi awal.
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cashflowChartData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <defs>
                      <linearGradient id="cumGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#C59B27" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#C59B27" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#CBD5E1' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#CBD5E1' }} />
                    <ReferenceLine y={0} stroke="#10B981" strokeDasharray="4 4" />
                    <Tooltip
                      formatter={(v: unknown) => `Rp${formatNumberID(Number(v), 2)} Miliar`}
                      contentStyle={{
                        backgroundColor: '#06101E',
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
                      stroke="#D4AF37"
                      strokeWidth={2.5}
                      fill="url(#cumGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* INTERACTIVE FINANCIAL SIMULATOR */}
          <div className="p-6 sm:p-8 rounded-2xl bg-white text-slate-900 border border-slate-200">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold mb-1">
                  <Calculator className="h-4 w-4" />
                  <span>Asumsi Simulasi Interaktif (Real-Time Recalculation)</span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-navy-900">
                  Interactive Financial Simulator (12 Parameter Utama)
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Ubah asumsi operasional, tarif Pemda, harga jual produk, CAPEX, atau OPEX untuk
                  menguji sensitivitas ROI, Payback, NPV, IRR, dan BEP secara langsung.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetSimulator}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  RESET DEFAULT
                </button>
                <button
                  type="button"
                  onClick={handleRunSimulate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  SIMULATE
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportFinancialsExcel(config, liveSimFinancials, 'Foresyndo_WTE_Simulator_Result')
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  EXPORT RESULT
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 py-6">
              <SimInput
                label="A. Kapasitas Sampah (ton/hari)"
                value={simDraft.capacityTpd}
                step={10}
                min={1}
                onChange={(val) => handleDraftChange('capacityTpd', val)}
              />
              <SimInput
                label="B. Hari Operasi (hari/tahun)"
                value={simDraft.operatingDays}
                step={5}
                min={1}
                onChange={(val) => handleDraftChange('operatingDays', val)}
              />
              <SimInput
                label="C. Jasa Angkut Pemda (Rp/ton)"
                value={simDraft.pemdaTransportFeePerTon}
                step={10000}
                min={0}
                onChange={(val) => handleDraftChange('pemdaTransportFeePerTon', val)}
              />
              <SimInput
                label="D. Tipping Fee Pengolahan (Rp/ton)"
                value={simDraft.tippingFeePerTon}
                step={10000}
                min={0}
                onChange={(val) => handleDraftChange('tippingFeePerTon', val)}
              />
              <SimInput
                label="E. Harga Jual CBG (Rp/ton)"
                value={simDraft.cbgPricePerTon}
                step={100000}
                min={0}
                onChange={(val) => handleDraftChange('cbgPricePerTon', val)}
              />
              <SimInput
                label="F. Harga Jual RDF (Rp/ton)"
                value={simDraft.rdfPricePerTon}
                step={25000}
                min={0}
                onChange={(val) => handleDraftChange('rdfPricePerTon', val)}
              />
              <SimInput
                label="G. Harga Jual LDPE (Rp/ton)"
                value={simDraft.ldpePricePerTon}
                step={50000}
                min={0}
                onChange={(val) => handleDraftChange('ldpePricePerTon', val)}
              />
              <SimInput
                label="H. Harga Jual PVC (Rp/ton)"
                value={simDraft.pvcPricePerTon}
                step={50000}
                min={0}
                onChange={(val) => handleDraftChange('pvcPricePerTon', val)}
              />
              <SimInput
                label="I. Harga Jual Ferrous (Rp/ton)"
                value={simDraft.ferrousPricePerTon}
                step={50000}
                min={0}
                onChange={(val) => handleDraftChange('ferrousPricePerTon', val)}
              />
              <SimInput
                label="J. Harga Jual Non-Ferrous (Rp/ton)"
                value={simDraft.nonFerrousPricePerTon}
                step={100000}
                min={0}
                onChange={(val) => handleDraftChange('nonFerrousPricePerTon', val)}
              />
              <SimInput
                label="K. Total CAPEX (Rp)"
                value={simDraft.totalCapexOverride ?? baseFinancials.totalCapex}
                step={1000000000}
                min={0}
                onChange={(val) => handleDraftChange('totalCapexOverride', val)}
              />
              <SimInput
                label="L. Total OPEX Tahunan (Rp)"
                value={simDraft.totalOpexOverride ?? baseFinancials.totalOpex}
                step={500000000}
                min={0}
                onChange={(val) => handleDraftChange('totalOpexOverride', val)}
              />
            </div>

            {/* Simulator Instant Output Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 pt-5 border-t border-slate-200 bg-slate-50 -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 px-6 sm:px-8 py-5 rounded-b-2xl">
              <SimResultBox
                label="Total Pendapatan"
                value={formatIDRMiliar(liveSimFinancials.totalRevenue)}
              />
              <SimResultBox
                label="Total OPEX"
                value={formatIDRMiliar(liveSimFinancials.totalOpex)}
              />
              <SimResultBox
                label="Cash Surplus"
                value={formatIDRMiliar(liveSimFinancials.operatingCashSurplus)}
                highlight
              />
              <SimResultBox
                label="Simple ROI"
                value={formatPercent(liveSimFinancials.simpleCashRoiPercent)}
              />
              <SimResultBox
                label="Payback"
                value={`${formatNumberID(liveSimFinancials.simplePaybackYears, 2)} Thn`}
              />
              <SimResultBox
                label="IRR 20 Thn"
                value={formatPercent(liveSimFinancials.irrPercent)}
                highlight
              />
              <SimResultBox
                label="NPV (10%)"
                value={formatIDRMiliar(liveSimFinancials.npv10Percent)}
              />
              <SimResultBox
                label="BEP"
                value={`${formatNumberID(liveSimFinancials.operatingBepTpd, 2)} TPD`}
              />
            </div>
          </div>

          {/* 20-YEAR CASHFLOW TABLE */}
          <div className="rounded-2xl bg-white text-slate-900 border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Proyeksi Arus Kas 20 Tahun <span aria-hidden="true">·</span> Tahun 0 s/d Tahun 20
                </p>
                <h3 className="font-display text-xl font-bold text-navy-900">
                  Tabel Cashflow Interaktif Proyek WTE {formatNumberID(simDraft.capacityTpd, 0)} TPD
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Asumsi: Tahun 0 investasi penuh · Tahun 1 operasi 70% & OPEX 90% · Tahun 2–19 normal
                  100% · Tahun 20 pengembalian modal kerja.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'all', label: 'Semua (0–20)' },
                      { id: 'early', label: 'Thn 0–5' },
                      { id: 'steady', label: 'Thn 6–19' },
                      { id: 'final', label: 'Thn 20' },
                    ] as { id: CashflowFilter; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCashflowFilter(f.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        cashflowFilter === f.id
                          ? 'bg-white text-navy-900 shadow-sm'
                          : 'text-slate-600 hover:text-navy-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => exportFinancialsExcel(config, activeFinancials)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-navy-900 hover:bg-slate-50 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => exportProposalPDF(config, activeFinancials, 'cashflow')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 text-xs font-semibold text-white hover:bg-navy-800 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  PDF
                </button>
              </div>
            </div>

            <div className="overflow-auto max-h-[460px] cashflow-scrollbar">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-navy-900 text-white sticky top-0 z-10">
                  <tr>
                    <th className="text-left font-semibold px-4 py-3 whitespace-nowrap">Periode</th>
                    <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Faktor Ops</th>
                    <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Revenue</th>
                    <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">OPEX</th>
                    <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Operating CF</th>
                    <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Investasi / MK</th>
                    <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Net Cashflow</th>
                    <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Cumulative CF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredCashflow.map((row) => {
                    const capitalFlow =
                      row.initialInvestment !== 0
                        ? row.initialInvestment
                        : row.workingCapitalReturn;
                    return (
                      <tr
                        key={row.year}
                        className={`hover:bg-slate-50 ${
                          row.year === 0 ? 'bg-slate-50 font-medium' : row.year === 20 ? 'bg-emerald-50/40' : ''
                        }`}
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="font-semibold text-navy-900">{row.label}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {row.year === 0 ? '-' : `${row.operatingFactor}%`}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {formatIDRExact(row.revenue)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatIDRExact(row.opex)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-navy-900 whitespace-nowrap">
                          {formatIDRExact(row.operatingCashflow)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap ${
                            capitalFlow < 0
                              ? 'text-red-600'
                              : capitalFlow > 0
                                ? 'text-emerald-700 font-semibold'
                                : 'text-slate-400'
                          }`}
                        >
                          {capitalFlow === 0 ? '-' : formatIDRExact(capitalFlow)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            row.netCashflow < 0 ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {formatIDRExact(row.netCashflow)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            row.cumulativeCashflow < 0 ? 'text-red-600' : 'text-navy-900'
                          }`}
                        >
                          {formatIDRExact(row.cumulativeCashflow)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
              <AlertCircle className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                Seluruh angka proyeksi merupakan hasil perhitungan terintegrasi dari model keuangan
                proyek (Asumsi simulasi &amp; Data dasar).
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

interface SimInputProps {
  label: string;
  value: number;
  step: number;
  min: number;
  onChange: (value: number) => void;
}

function SimInput({ label, value, step, min, onChange }: SimInputProps) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-slate-700 mb-1.5">{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? Math.round(value) : 0}
        step={step}
        min={min}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed) && parsed >= min) {
            onChange(parsed);
          }
        }}
        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
      />
    </label>
  );
}

function SimResultBox({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="p-3 rounded-lg bg-white border border-slate-200">
      <p className="text-[11px] text-slate-500 truncate">{label}</p>
      <p
        className={`font-display text-sm font-bold tabular-nums mt-0.5 truncate ${
          highlight ? 'text-emerald-700' : 'text-navy-900'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

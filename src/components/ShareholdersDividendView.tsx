import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  Calculator,
  CalendarClock,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  History,
  Info,
  PieChart as PieChartIcon,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ComputedFinancials,
  DividendHistoryEntry,
  ProjectConfig,
} from '../types/project';
import { exportDividendExcel, exportDividendPDF } from '../utils/exporters';
import {
  buildDividendForecast20Years,
  calculateDividendDistribution,
  formatIDRExact,
  formatIDRMiliar,
  formatNumberID,
  formatPercent,
  SPV_SHAREHOLDING_STRUCTURE,
} from '../utils/financialEngine';

interface ShareholdersDividendViewProps {
  config: ProjectConfig;
  financials: ComputedFinancials;
  onBackToPortal: () => void;
}

type DividendMenuTab = 'overview' | 'forecast' | 'history';

export function ShareholdersDividendView({
  config,
  financials,
  onBackToPortal,
}: ShareholdersDividendViewProps) {
  const [activeTab, setActiveTab] = useState<DividendMenuTab>('overview');

  // Interactive Calculator State: defaults to Normal Year Operating Cash Surplus (Rp90,29 Miliar)
  const [distributableProfitInput, setDistributableProfitInput] = useState<number>(
    Math.round(financials.operatingCashSurplus)
  );
  // Forecast conversion ratio from Operating Cashflow -> Distributable Net Profit (default 100%)
  const [forecastProfitRatioPct, setForecastProfitRatioPct] = useState<number>(100);

  // Persistent Dividend History State (RUPS Records)
  const [historyRows, setHistoryRows] = useState<DividendHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(true);
  const [showAddHistoryForm, setShowAddHistoryForm] = useState<boolean>(false);

  // New RUPS Dividend Record Form State
  const [fiscalYear, setFiscalYear] = useState<number>(new Date().getFullYear());
  const [rupsDate, setRupsDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [rupsResolutionNumber, setRupsResolutionNumber] = useState<string>('');
  const [approvalStatus, setApprovalStatus] = useState<DividendHistoryEntry['approvalStatus']>(
    'Draf Usulan RUPS'
  );
  const [historyProfitInput, setHistoryProfitInput] = useState<number>(
    Math.round(financials.operatingCashSurplus)
  );
  const [historyNotes, setHistoryNotes] = useState<string>(
    'Pembagian dividen mengacu pada RUPS, anggaran dasar SPV, dan ketentuan pencadangan laba.'
  );
  const [savingHistory, setSavingHistory] = useState<boolean>(false);
  const [historyError, setHistoryError] = useState<string>('');

  const loadHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/dividends/history');
      if (res.ok) {
        const list = (await res.json()) as DividendHistoryEntry[];
        setHistoryRows(list);
      }
    } catch {
      // keep current state if unreachable
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const simulation = useMemo(
    () => calculateDividendDistribution(distributableProfitInput),
    [distributableProfitInput]
  );

  const forecastRows = useMemo(
    () => buildDividendForecast20Years(financials, forecastProfitRatioPct / 100),
    [financials, forecastProfitRatioPct]
  );

  const total20YearRetained =
    forecastRows.length > 0 ? forecastRows[forecastRows.length - 1].cumulativeRetainedEarnings : 0;
  const total20YearDividend =
    forecastRows.length > 0 ? forecastRows[forecastRows.length - 1].cumulativeTotalDividend : 0;

  const year1Cashflow = financials.cashflowRows.find((r) => r.year === 1)?.operatingCashflow ?? 0;

  // Chart Data
  const shareholdingDonutData = SPV_SHAREHOLDING_STRUCTURE.map((s) => ({
    name: s.id === 'bumd' ? 'BUMD (8%)' : s.id === 'investor' ? 'Investor (62%)' : 'Developer (30%)',
    value: s.sharePercent,
    color: s.color,
  }));

  const dividendPieData = simulation.allocations.map((a) => ({
    name:
      a.id === 'bumd'
        ? `BUMD (${a.sharePercent}%)`
        : a.id === 'investor'
          ? `Investor (${a.sharePercent}%)`
          : `Developer (${a.sharePercent}%)`,
    value: Number((a.dividendAmount / 1_000_000_000).toFixed(2)),
    rawAmount: a.dividendAmount,
    sharePercent: a.sharePercent,
    color: a.color,
  }));

  const retainedChartData = forecastRows.map((row) => ({
    year: `T${row.year}`,
    annualRetainedMiliar: Number((row.retainedEarnings / 1_000_000_000).toFixed(2)),
    cumRetainedMiliar: Number((row.cumulativeRetainedEarnings / 1_000_000_000).toFixed(2)),
  }));

  const dividendProjectionChartData = forecastRows.map((row) => ({
    year: `T${row.year}`,
    BUMD: Number((row.bumdDividend / 1_000_000_000).toFixed(2)),
    Investor: Number((row.investorDividend / 1_000_000_000).toFixed(2)),
    Developer: Number((row.developerDividend / 1_000_000_000).toFixed(2)),
  }));

  const handleSaveHistoryRecord = async (e: FormEvent) => {
    e.preventDefault();
    setHistoryError('');
    if (!rupsResolutionNumber.trim() || historyProfitInput <= 0) {
      setHistoryError('Mohon isi nomor risalah RUPS dan laba bersih tersedia (> 0).');
      return;
    }

    setSavingHistory(true);
    try {
      const res = await fetch('/api/dividends/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fiscalYear,
          rupsDate,
          rupsResolutionNumber,
          approvalStatus,
          distributableNetProfit: historyProfitInput,
          notes: historyNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan catatan dividen RUPS.');
      }
      setHistoryRows((prev) => [data as DividendHistoryEntry, ...prev]);
      setRupsResolutionNumber('');
      setShowAddHistoryForm(false);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Terjadi kesalahan penyimpanan.');
    } finally {
      setSavingHistory(false);
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      const res = await fetch(`/api/dividends/history/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setHistoryRows((prev) => prev.filter((item) => item.id !== id));
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen">
      {/* Executive Header */}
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
                onClick={() => exportDividendExcel(config, simulation, forecastRows, historyRows)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                Export Dividend Excel
              </button>
              <button
                type="button"
                onClick={() => exportDividendPDF(config, simulation, forecastRows, historyRows)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                Download Laporan Dividen PDF
              </button>
            </div>
          </div>

          <p className="text-xs font-semibold text-emerald-300 mb-2">
            TATA KELOLA SPV &amp; DISTRIBUSI LABA <span aria-hidden="true">·</span> {config.company.companyName}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            SHAREHOLDERS &amp; DIVIDEND DISTRIBUTION
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-2 max-w-3xl">
            Struktur kepemilikan saham permanen Special Purpose Vehicle (SPV), kebijakan alokasi
            dividen 60%, dana ditahan perusahaan 40%, kalkulator simulasi interaktif, serta proyeksi
            distribusi 20 tahun.
          </p>

          {/* Permanent Policy KPI Bar */}
          <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div>
              <p className="text-xs text-slate-400">Kepemilikan BUMD</p>
              <p className="font-display text-2xl font-bold text-sky-300 tabular-nums mt-0.5">8%</p>
              <p className="text-[11px] text-slate-400">Permanen SPV</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Kepemilikan Investor</p>
              <p className="font-display text-2xl font-bold text-emerald-300 tabular-nums mt-0.5">62%</p>
              <p className="text-[11px] text-slate-400">Permanen SPV</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Kepemilikan Developer</p>
              <p className="font-display text-2xl font-bold text-amber-300 tabular-nums mt-0.5">30%</p>
              <p className="text-[11px] text-slate-400">Permanen SPV</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Rasio Dividen</p>
              <p className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">60%</p>
              <p className="text-[11px] text-emerald-300">Dari Laba Bersih Dibagikan</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Retained Earnings</p>
              <p className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">40%</p>
              <p className="text-[11px] text-amber-300">Dana Ditahan Perusahaan</p>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Menu: Ringkasan & Kalkulator | Dividend Forecast | Dividend History */}
      <div className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <PieChartIcon className="h-3.5 w-3.5" />
              Struktur &amp; Kalkulator Dividen
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('forecast')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'forecast'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Dividend Forecast (20 Tahun)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Dividend History ({historyRows.length})
            </button>
          </div>

          <p className="text-xs text-slate-500">
            Total Pembagian Dividen: <strong className="text-navy-900">100% dari Alokasi Dividen</strong> ·
            Dana Ditahan Terpisah (40%)
          </p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {activeTab === 'overview' && (
          <>
            {/* Interactive Shareholder Dividend Calculator */}
            <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold mb-1">
                    <Calculator className="h-4 w-4" />
                    <span>Shareholder Dividend Calculator · Asumsi Simulasi Interaktif</span>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-navy-900">
                    Simulasi Pembagian Dividen Berdasarkan Laba Bersih Tersedia
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDistributableProfitInput(Math.round(year1Cashflow))}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-navy-900 cursor-pointer"
                  >
                    Pakai Tahun 1 ({formatIDRMiliar(year1Cashflow)})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDistributableProfitInput(Math.round(financials.operatingCashSurplus))
                    }
                    className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 cursor-pointer"
                  >
                    Pakai Tahun Normal ({formatIDRMiliar(financials.operatingCashSurplus)})
                  </button>
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-8 pt-6 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Laba Bersih yang Tersedia untuk Dibagikan (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={500000000}
                      value={distributableProfitInput}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val >= 0) {
                          setDistributableProfitInput(val);
                        }
                      }}
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono font-bold tabular-nums text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </label>

                  <input
                    type="range"
                    min={0}
                    max={200_000_000_000}
                    step={1_000_000_000}
                    value={Math.min(200_000_000_000, distributableProfitInput)}
                    onChange={(e) => setDistributableProfitInput(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5 font-mono text-slate-700">
                    <p>Total Dividend = Laba Bersih × 60% = {formatIDRExact(simulation.totalDividend)}</p>
                    <p>
                      Retained Earnings = Laba Bersih × 40% = {formatIDRExact(simulation.retainedEarnings)}
                    </p>
                  </div>
                </div>

                {/* Live Formula Output Cards */}
                <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
                  <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <p className="text-xs font-semibold text-emerald-800">
                      Total Dividen Dibagikan (60%)
                    </p>
                    <p className="font-display text-2xl font-extrabold text-emerald-900 tabular-nums mt-1">
                      {formatIDRMiliar(simulation.totalDividend)}
                    </p>
                    <p className="text-xs font-mono text-emerald-800 mt-1 tabular-nums">
                      {formatIDRExact(simulation.totalDividend)}
                    </p>
                    <p className="text-[11px] text-emerald-700 mt-2">
                      100% didistribusikan ke BUMD (8%), Investor (62%), Developer (30%).
                    </p>
                  </div>

                  <div className="p-5 rounded-xl bg-slate-100 border border-slate-300">
                    <p className="text-xs font-semibold text-navy-900">
                      Dana Ditahan / Retained Earnings (40%)
                    </p>
                    <p className="font-display text-2xl font-extrabold text-navy-900 tabular-nums mt-1">
                      {formatIDRMiliar(simulation.retainedEarnings)}
                    </p>
                    <p className="text-xs font-mono text-slate-700 mt-1 tabular-nums">
                      {formatIDRExact(simulation.retainedEarnings)}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-2">
                      Cadangan modal SPV. Bukan pendapatan atau dividen pemegang saham.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart 1: Shareholding Donut Chart & Chart 2: Dividend Distribution Pie Chart */}
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-white border border-slate-200">
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Visualisasi 01 · Struktur Permanen SPV
                </p>
                <h3 className="font-display text-lg font-bold text-navy-900">
                  Shareholding Structure (Donut Chart)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Komposisi kepemilikan saham permanen: BUMD 8%, Investor 62%, Developer 30%.
                </p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={shareholdingDonutData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={62}
                        outerRadius={98}
                        paddingAngle={2}
                      >
                        {shareholdingDonutData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown) => [`${formatNumberID(Number(val), 0)}%`, 'Porsi Saham']}
                        contentStyle={{
                          backgroundColor: '#0B192C',
                          borderColor: '#1E3A63',
                          borderRadius: '8px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                      />
                      <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white border border-slate-200">
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Visualisasi 02 · Alokasi Dividen 60% Laba Bersih
                </p>
                <h3 className="font-display text-lg font-bold text-navy-900">
                  Dividend Distribution (Pie Chart)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Distribusi 100% alokasi dividen ({formatIDRMiliar(simulation.totalDividend)}) sesuai
                  porsi kepemilikan saham.
                </p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dividendPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        outerRadius={98}
                      >
                        {dividendPieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown) => [
                          `Rp${formatNumberID(Number(val), 2)} Miliar`,
                          'Nilai Dividen',
                        ]}
                        contentStyle={{
                          backgroundColor: '#0B192C',
                          borderColor: '#1E3A63',
                          borderRadius: '8px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                      />
                      <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Automated Shareholder Dividend & Retained Earnings Table */}
            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-700 mb-1">
                    Tabel Otomatis Distribusi Dividen &amp; Dana Ditahan
                  </p>
                  <h3 className="font-display text-xl font-bold text-navy-900">
                    Rincian Pembagian Dividen Pemegang Saham &amp; Retained Earnings SPV
                  </h3>
                </div>
                <span className="text-xs font-mono text-slate-600">
                  Basis Laba: {formatIDRExact(simulation.distributableNetProfit)}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-navy-900 text-white text-xs">
                    <tr>
                      <th className="text-left font-semibold px-5 py-3.5">Nama Pemegang Saham</th>
                      <th className="text-right font-semibold px-5 py-3.5">Persentase Saham</th>
                      <th className="text-right font-semibold px-5 py-3.5">Total Dividen SPV (60%)</th>
                      <th className="text-right font-semibold px-5 py-3.5">Nilai Dividen Masing-Masing</th>
                      <th className="text-right font-semibold px-5 py-3.5">Dana Ditahan (40%)</th>
                      <th className="text-right font-semibold px-5 py-3.5">Akumulasi Laba Ditahan (20 Thn)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {simulation.allocations.map((holder) => (
                      <tr key={holder.id} className="hover:bg-slate-50">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-navy-900">{holder.name}</p>
                          <p className="text-xs text-slate-500">{holder.role}</p>
                        </td>
                        <td className="px-5 py-4 text-right font-mono font-semibold tabular-nums text-navy-900">
                          {formatPercent(holder.sharePercent, 0)}
                        </td>
                        <td className="px-5 py-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatIDRExact(simulation.totalDividend)}
                        </td>
                        <td className="px-5 py-4 text-right font-mono font-bold tabular-nums text-emerald-700 whitespace-nowrap">
                          {formatIDRExact(holder.dividendAmount)}
                        </td>
                        <td className="px-5 py-4 text-right text-xs text-slate-500 whitespace-nowrap">
                          Disimpan di SPV (Bukan dividen)
                        </td>
                        <td className="px-5 py-4 text-right text-xs text-slate-500 whitespace-nowrap">
                          Ekuitas Internal SPV
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-navy-900 text-white font-bold">
                      <td className="px-5 py-4">
                        TOTAL ALOKASI DIVIDEN (100%) &amp; DANA DITAHAN SPV
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums">
                        {formatPercent(simulation.totalAllocatedPercent, 0)}
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatIDRExact(simulation.totalDividend)}
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums text-emerald-300 whitespace-nowrap">
                        {formatIDRExact(simulation.totalAllocatedDividend)}
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums text-amber-300 whitespace-nowrap">
                        {formatIDRExact(simulation.retainedEarnings)}
                      </td>
                      <td className="px-5 py-4 text-right font-mono tabular-nums text-amber-300 whitespace-nowrap">
                        {formatIDRMiliar(total20YearRetained)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="p-4 bg-amber-50 border-t border-amber-200 flex items-start gap-3">
                <Info className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 leading-relaxed">
                  <strong>Pemisahan Akuntansi Wajib:</strong> Dana ditahan sebesar 40% (
                  <strong className="font-mono">{formatIDRExact(simulation.retainedEarnings)}</strong>{' '}
                  pada simulasi tahunan ini) merupakan cadangan modal internal SPV untuk penguatan
                  likuiditas dan pemeliharaan jangka panjang, sehingga{' '}
                  <strong>tidak boleh dianggap sebagai pendapatan atau dividen pemegang saham</strong>.
                </p>
              </div>
            </div>
          </>
        )}

        {activeTab === 'forecast' && (
          <>
            {/* Forecast Controls & Summary */}
            <div className="p-6 rounded-2xl bg-white border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Dividend Forecast · Proyeksi 20 Tahun Operasi (Tahun 1–20)
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-navy-900">
                  Proyeksi Pembagian Dividen &amp; Akumulasi Retained Earnings
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Tersinkronisasi langsung dengan model Cashflow 20 Tahun (Tahun 1 faktor operasi 70%,
                  Tahun 2–20 operasi penuh 100%).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">
                    Rasio Laba Bersih Dibagikan dari Operating CF (%)
                  </span>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    step={5}
                    value={forecastProfitRatioPct}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 0 && val <= 100) {
                        setForecastProfitRatioPct(val);
                      }
                    }}
                    className="w-40 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono font-semibold tabular-nums text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </label>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Total Dividen 20 Tahun (60%)</p>
                  <p className="font-display font-bold text-emerald-700 text-base tabular-nums">
                    {formatIDRMiliar(total20YearDividend)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Akumulasi Laba Ditahan (40%)</p>
                  <p className="font-display font-bold text-navy-900 text-base tabular-nums">
                    {formatIDRMiliar(total20YearRetained)}
                  </p>
                </div>
              </div>
            </div>

            {/* Chart 3: Retained Earnings Akumulasi Tahunan & Chart 5: Dividend Projection 20 Years */}
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-white border border-slate-200">
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Visualisasi 03 · Dana Ditahan Perusahaan (40%)
                </p>
                <h3 className="font-display text-lg font-bold text-navy-900">
                  Retained Earnings — Grafik Akumulasi Tahunan (Miliar Rp)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Menampilkan tambahan dana ditahan tahunan (40%) dan akumulasi laba ditahan SPV
                  selama 20 tahun.
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={retainedChartData}
                      margin={{ top: 10, right: 12, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip
                        formatter={(val: unknown) => `Rp${formatNumberID(Number(val), 2)} Miliar`}
                        contentStyle={{
                          backgroundColor: '#0B192C',
                          borderColor: '#1E3A63',
                          borderRadius: '8px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar
                        dataKey="annualRetainedMiliar"
                        name="Dana Ditahan Tahunan (40%)"
                        fill="#0B192C"
                        radius={[4, 4, 0, 0]}
                      />
                      <Area
                        type="monotone"
                        dataKey="cumRetainedMiliar"
                        name="Akumulasi Laba Ditahan"
                        fill="#FEF3C7"
                        stroke="#C59B27"
                        strokeWidth={2.5}
                      />
                      <Line
                        type="monotone"
                        dataKey="cumRetainedMiliar"
                        legendType="none"
                        stroke="#C59B27"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white border border-slate-200">
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Visualisasi 05 · Alokasi Dividen 20 Tahun
                </p>
                <h3 className="font-display text-lg font-bold text-navy-900">
                  Dividend Projection 20 Years per Pemegang Saham (Miliar Rp)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Proyeksi dividen tahunan untuk BUMD (8%), Investor (62%), dan Developer (30%).
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dividendProjectionChartData}
                      margin={{ top: 10, right: 12, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip
                        formatter={(val: unknown) => `Rp${formatNumberID(Number(val), 2)} Miliar`}
                        contentStyle={{
                          backgroundColor: '#0B192C',
                          borderColor: '#1E3A63',
                          borderRadius: '8px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="BUMD" name="BUMD (8%)" stackId="div" fill="#0284C7" />
                      <Bar dataKey="Investor" name="Investor (62%)" stackId="div" fill="#059669" />
                      <Bar
                        dataKey="Developer"
                        name="Developer (30%)"
                        stackId="div"
                        fill="#C59B27"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* 20-Year Forecast Table */}
            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-navy-900">
                    Jadwal Proyeksi Dividen &amp; Akumulasi Dana Ditahan (Tahun 1–20)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Asumsi simulasi: 60% dividen dibagi (100% terdistribusi) dan 40% ditahan di SPV.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportDividendExcel(config, simulation, forecastRows, historyRows)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-navy-900 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                    Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => exportDividendPDF(config, simulation, forecastRows, historyRows)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 text-xs font-semibold text-white hover:bg-navy-800 cursor-pointer"
                  >
                    <FileTextIconFallback />
                    PDF
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[500px]">
                <table className="w-full text-xs">
                  <thead className="bg-navy-900 text-white sticky top-0 z-10">
                    <tr>
                      <th className="text-left font-semibold px-4 py-3 whitespace-nowrap">Tahun</th>
                      <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Laba Bersih</th>
                      <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Total Dividen (60%)</th>
                      <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">BUMD (8%)</th>
                      <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Investor (62%)</th>
                      <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Developer (30%)</th>
                      <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Dana Ditahan (40%)</th>
                      <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">Akumulasi Ditahan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {forecastRows.map((row) => (
                      <tr key={row.year} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-navy-900 whitespace-nowrap">
                          Tahun {row.year}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatIDRMiliar(row.distributableNetProfit)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                          {formatIDRMiliar(row.totalDividend)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-sky-700 whitespace-nowrap">
                          {formatIDRMiliar(row.bumdDividend)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                          {formatIDRMiliar(row.investorDividend)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                          {formatIDRMiliar(row.developerDividend)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {formatIDRMiliar(row.retainedEarnings)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-navy-900 whitespace-nowrap">
                          {formatIDRMiliar(row.cumulativeRetainedEarnings)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === 'history' && (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Dividend History · Catatan Keputusan RUPS
                </p>
                <h2 className="font-display text-xl font-bold text-navy-900">
                  Riwayat Pembagian Dividen Tahunan SPV
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Mencatat realisasi pembagian dividen yang telah disahkan melalui Rapat Umum Pemegang
                  Saham (RUPS) dan tersimpan di database server.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddHistoryForm((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="h-4 w-4" />
                {showAddHistoryForm ? 'Tutup Formulir RUPS' : 'Catat Resolusi RUPS Dividen'}
              </button>
            </div>

            {showAddHistoryForm && (
              <form
                onSubmit={handleSaveHistoryRecord}
                className="p-6 rounded-2xl bg-white border border-emerald-300 space-y-4"
              >
                <h3 className="font-display font-bold text-base text-navy-900">
                  Formulir Pencatatan Keputusan RUPS Pembagian Dividen
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1">Tahun Buku</span>
                    <input
                      type="number"
                      min={2020}
                      max={2060}
                      value={fiscalYear}
                      onChange={(e) => setFiscalYear(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1">Tanggal RUPS</span>
                    <input
                      type="date"
                      value={rupsDate}
                      onChange={(e) => setRupsDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1">
                      Nomor Risalah RUPS *
                    </span>
                    <input
                      type="text"
                      required
                      value={rupsResolutionNumber}
                      onChange={(e) => setRupsResolutionNumber(e.target.value)}
                      placeholder="Contoh: RUPS-SPV/001/2028"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1">
                      Status Keputusan
                    </span>
                    <select
                      value={approvalStatus}
                      onChange={(e) =>
                        setApprovalStatus(
                          e.target.value as DividendHistoryEntry['approvalStatus']
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="Draf Usulan RUPS">Draf Usulan RUPS</option>
                      <option value="Disetujui RUPS">Disetujui RUPS</option>
                    </select>
                  </label>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1">
                      Laba Bersih Tersedia untuk Dibagikan (Rp) *
                    </span>
                    <input
                      type="number"
                      min={1}
                      step={500000000}
                      value={historyProfitInput}
                      onChange={(e) => setHistoryProfitInput(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1">Catatan</span>
                    <input
                      type="text"
                      value={historyNotes}
                      onChange={(e) => setHistoryNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </label>
                </div>

                {historyError && (
                  <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {historyError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddHistoryForm(false)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingHistory}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {savingHistory ? 'Menyimpan...' : 'Simpan Catatan Dividen'}
                  </button>
                </div>
              </form>
            )}

            {loadingHistory ? (
              <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-sm text-slate-500">
                Memuat riwayat pembagian dividen...
              </div>
            ) : historyRows.length === 0 ? (
              <div className="p-10 rounded-2xl bg-white border border-dashed border-slate-300 text-center space-y-3">
                <BookOpenCheck className="h-9 w-9 text-slate-400 mx-auto" />
                <h3 className="font-display font-bold text-base text-navy-900">
                  Belum Ada Riwayat Pembagian Dividen RUPS Tercatat
                </h3>
                <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
                  Proyek WTE 300 TPD saat ini berada pada fase pengembangan. Catatan pembagian
                  dividen historis akan muncul di sini setelah SPV beroperasi komersial dan
                  menerbitkan risalah keputusan RUPS tahunan.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddHistoryForm(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Catatan Simulasi / RUPS Pertama
                </button>
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="bg-navy-900 text-white text-xs">
                      <tr>
                        <th className="text-left font-semibold px-4 py-3">Tahun Buku &amp; RUPS</th>
                        <th className="text-left font-semibold px-4 py-3">Status</th>
                        <th className="text-right font-semibold px-4 py-3">Laba Bersih</th>
                        <th className="text-right font-semibold px-4 py-3">Dividen (60%)</th>
                        <th className="text-right font-semibold px-4 py-3">BUMD (8%)</th>
                        <th className="text-right font-semibold px-4 py-3">Investor (62%)</th>
                        <th className="text-right font-semibold px-4 py-3">Developer (30%)</th>
                        <th className="text-right font-semibold px-4 py-3">Ditahan (40%)</th>
                        <th className="text-right font-semibold px-4 py-3">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {historyRows.map((h) => (
                        <tr key={h.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-navy-900">
                              Tahun Buku {h.fiscalYear} · {h.rupsResolutionNumber}
                            </p>
                            <p className="text-xs text-slate-500">
                              Tanggal RUPS: {h.rupsDate} · {h.notes}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                            {h.approvalStatus}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {formatIDRMiliar(h.distributableNetProfit)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                            {formatIDRMiliar(h.totalDividend)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {formatIDRMiliar(h.bumdDividend)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {formatIDRMiliar(h.investorDividend)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {formatIDRMiliar(h.developerDividend)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-navy-900 whitespace-nowrap">
                            {formatIDRMiliar(h.retainedEarnings)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              aria-label="Hapus catatan"
                              onClick={() => handleDeleteHistory(h.id)}
                              className="p-1.5 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mandatory Corporate & RUPS Governance Clause */}
        <div className="p-6 rounded-2xl bg-[#0B192C] text-white border border-navy-800 flex items-start gap-4">
          <Scale className="h-6 w-6 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="font-display font-bold text-sm sm:text-base text-amber-300">
              Ketentuan Tata Kelola, RUPS &amp; Pencadangan Laba
            </h3>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Semua keputusan pembagian dividen harus mengikuti Rapat Umum Pemegang Saham (RUPS),
              anggaran dasar perseroan, peraturan perundang-undangan perseroan terbatas yang berlaku,
              serta ketentuan pencadangan laba wajib. Dana ditahan perusahaan sebesar 40% merupakan
              ekuitas/cadangan internal SPV dan tidak boleh dianggap sebagai pendapatan atau dividen
              pemegang saham.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function FileTextIconFallback() {
  return <FileDown className="h-3.5 w-3.5" />;
}

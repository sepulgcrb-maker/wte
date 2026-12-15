import { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Factory,
  Filter,
  Flame,
  Info,
  Layers,
  Recycle,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ComputedFinancials, ProjectConfig } from '../types/project';
import { formatNumberID } from '../utils/financialEngine';

interface TechnologyAndProductionProps {
  config: ProjectConfig;
  financials: ComputedFinancials;
}

const PROCESS_STAGES = [
  {
    id: 'collection',
    step: '01',
    title: 'Waste Collection',
    subtitle: '40 Unit Compactor Truck',
    icon: Truck,
    description:
      'Pengumpulan sampah perkotaan terjadwal dari titik transfer/TPS menuju fasilitas WTE menggunakan 40 unit compactor truck berkapasitas tinggi.',
    outputs: ['Pasokan Harian 300 TPD', 'Layanan Jasa Angkut Pemda'],
  },
  {
    id: 'receiving',
    step: '02',
    title: 'Waste Receiving',
    subtitle: 'Jembatan Timbang & Reception Pit',
    icon: Factory,
    description:
      'Penimbangan digital terintegrasi, pencatatan tonase masuk untuk akuntabilitas tipping fee Pemda, dan pengendalian bau di area bongkar tertutup.',
    outputs: ['Audit Tonase Real-Time', '99.000 Ton / Tahun'],
  },
  {
    id: 'sorting',
    step: '03',
    title: 'Waste Sorting',
    subtitle: 'Lini Pemilahan OGB & Pemulihan Material',
    icon: Filter,
    description:
      'Pemisahan mekanikal dan optikal untuk memisahkan fraksi organik basah dari fraksi bernilai kalor tinggi serta material daur ulang.',
    outputs: ['RDF', 'LDPE', 'PVC', 'Ferrous', 'Non-Ferrous'],
  },
  {
    id: 'organic',
    step: '04',
    title: 'Organic Waste Processing',
    subtitle: 'Pra-Pengolahan Slurry Organik',
    icon: Layers,
    description:
      'Pencacahan halus, pemisahan kontaminan inert, dan pengkondisian kadar air bahan organik sebelum masuk ke reaktor biogas.',
    outputs: ['61.011 Ton Organik ke Fermentor'],
  },
  {
    id: 'ad',
    step: '05',
    title: 'Anaerobic Digestion',
    subtitle: 'Fermentor Biogas Terkendali',
    icon: Cpu,
    description:
      'Proses dekomposisi anaerobik terkendali di dalam tangki fermentor tertutup untuk menghasilkan biogas mentah kaya metana secara stabil.',
    outputs: ['Biogas Mentah (CH4)', 'Pengendalian Emisi Metana'],
  },
  {
    id: 'cbg',
    step: '06',
    title: 'CBG Production',
    subtitle: 'Purifikasi & Kompresi Biogas',
    icon: Flame,
    description:
      'Pemurnian biogas (upgrading) dan kompresi menjadi Compressed Biogas (CBG) berstandar bahan bakar industri atau substitusi gas alam.',
    outputs: ['2.739 Ton CBG / Tahun'],
  },
];

const SECONDARY_STREAMS = [
  { name: 'RDF (Refuse Derived Fuel)', desc: 'Bahan bakar alternatif industri semen dan pembangkit.', color: '#059669' },
  { name: 'LDPE', desc: 'Polimer plastik film terpilah untuk industri daur ulang.', color: '#0284C7' },
  { name: 'PVC', desc: 'Fraksi plastik keras terpilah bernilai jual komersial.', color: '#0D9488' },
  { name: 'Ferrous', desc: 'Logam besi dipisahkan melalui magnetic separator.', color: '#475569' },
  { name: 'Non-Ferrous', desc: 'Aluminium dan logam non-besi melalui eddy current separator.', color: '#C59B27' },
];

export function TechnologyAndProduction({ config, financials }: TechnologyAndProductionProps) {
  const [selectedStageId, setSelectedStageId] = useState<string>('sorting');
  const activeStage = PROCESS_STAGES.find((s) => s.id === selectedStageId) ?? PROCESS_STAGES[0];

  const productionRows = [
    {
      name: 'Organik ke Fermentor',
      ton: financials.production.organicToFermentorTon,
      role: 'Feedstock Internal Anaerobic Digestion',
      classification: 'Perlu validasi',
      color: '#1E3A63',
    },
    {
      name: 'RDF (Refuse Derived Fuel)',
      ton: financials.production.rdfTon,
      role: 'Produk Energi Alternatif Padat',
      classification: 'Asumsi simulasi',
      color: '#059669',
    },
    {
      name: 'LDPE (Plastik Film)',
      ton: financials.production.ldpeTon,
      role: 'Material Daur Ulang Polimer',
      classification: 'Perlu validasi',
      color: '#0EA5E9',
    },
    {
      name: 'CBG (Compressed Biogas)',
      ton: financials.production.cbgTon,
      role: 'Produk Bahan Bakar Gas Terbarukan',
      classification: 'Asumsi simulasi',
      color: '#10B981',
    },
    {
      name: 'Logam Non-Ferrous',
      ton: financials.production.nonFerrousTon,
      role: 'Material Daur Ulang Logam Bernilai Tinggi',
      classification: 'Perlu validasi',
      color: '#C59B27',
    },
    {
      name: 'PVC (Plastik Keras)',
      ton: financials.production.pvcTon,
      role: 'Material Daur Ulang Polimer',
      classification: 'Perlu validasi',
      color: '#6366F1',
    },
    {
      name: 'Logam Ferrous',
      ton: financials.production.ferrousTon,
      role: 'Material Daur Ulang Besi',
      classification: 'Perlu validasi',
      color: '#64748B',
    },
  ];

  const chartData = productionRows.map((r) => ({
    name: r.name.split(' (')[0],
    ton: Math.round(r.ton),
    color: r.color,
  }));

  return (
    <>
      {/* 3. TECHNOLOGY WTE */}
      <section id="teknologi-wte" className="py-16 lg:py-24 bg-[#0B192C] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
            <div>
              <p className="text-xs font-semibold text-emerald-400 mb-2">
                02. Teknologi WTE <span aria-hidden="true">·</span> Alur Proses Terpadu
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Diagram Alur Pengolahan Sampah & Pemulihan Energi
              </h2>
            </div>
            <p className="text-sm text-slate-300 max-w-xl">
              Klik setiap tahapan proses untuk meninjau fungsi teknis, peralatan industri, dan keluaran
              fraksi material pada fasilitas {formatNumberID(config.operations.capacityTpd, 0)} TPD.
            </p>
          </div>

          {/* Interactive Process Flow Stepper */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
            {PROCESS_STAGES.map((stage, index) => {
              const Icon = stage.icon;
              const isSelected = stage.id === selectedStageId;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setSelectedStageId(stage.id)}
                  className={`relative text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-600/20 border-emerald-400 text-white'
                      : 'bg-[#132847]/70 border-white/10 text-slate-300 hover:border-white/30 hover:bg-[#132847]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs font-semibold text-emerald-300">
                      {stage.step}
                    </span>
                    <Icon className={`h-5 w-5 ${isSelected ? 'text-emerald-300' : 'text-slate-400'}`} />
                  </div>
                  <p className="font-display font-semibold text-sm text-white leading-snug">
                    {stage.title}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{stage.subtitle}</p>
                  {index < PROCESS_STAGES.length - 1 && (
                    <ArrowRight className="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/70 z-10" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Stage Details + Secondary Material Recovery Branches */}
          <div className="grid lg:grid-cols-12 gap-6 items-stretch mb-12">
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-xl bg-[#132847]/65 border border-white/10 flex flex-col justify-between">
              <div>
                <p className="text-xs text-emerald-300 font-medium mb-2">
                  Tahap {activeStage.step} <span aria-hidden="true">·</span> {activeStage.subtitle}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white mb-3">
                  {activeStage.title}
                </h3>
                <p className="text-slate-200 leading-relaxed mb-6">{activeStage.description}</p>
              </div>
              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300">
                <span className="font-semibold text-amber-300">Keluaran Utama:</span>
                {activeStage.outputs.map((out, i) => (
                  <span key={out} className="inline-flex items-center gap-2">
                    {i > 0 && <span aria-hidden="true" className="text-slate-500">·</span>}
                    <span>{out}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 p-6 sm:p-8 rounded-xl bg-[#06101E]/80 border border-white/10">
              <div className="flex items-center gap-2 mb-4">
                <Recycle className="h-4 w-4 text-emerald-400" />
                <h3 className="font-display font-semibold text-base text-white">
                  Pemulihan Fraksi Material Non-Organik
                </h3>
              </div>
              <p className="text-xs text-slate-400 mb-5">
                Selain jalur biogas organik, lini pemilahan memulihkan lima fraksi komoditas bernilai
                ekonomi:
              </p>
              <div className="space-y-3">
                {SECONDARY_STREAMS.map((stream) => (
                  <div
                    key={stream.name}
                    className="flex items-start justify-between gap-3 pb-2.5 border-b border-white/10 last:border-b-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{stream.name}</p>
                      <p className="text-xs text-slate-400">{stream.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Industrial Plant Visuals */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-xl overflow-hidden border border-white/10 bg-[#132847]/50">
              <div className="aspect-[4/3] w-full overflow-hidden bg-navy-950">
                <img
                  src="/assets/aistudio/Gemini_Generated_Image_x72rxkx72rxkx72r_dae5b78b.jpeg"
                  alt="Reaktor Anaerobic Digestion dan fasilitas pemurnian Compressed Biogas (CBG)"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <p className="text-xs text-emerald-300 mb-1">Unit Pengolahan Organik · Anaerobic Digestion</p>
                <h4 className="font-display font-semibold text-white text-base">
                  Reaktor Biogas & CBG Upgrading Skid
                </h4>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  Mengolah {formatNumberID(financials.production.organicToFermentorTon, 0)} ton fraksi organik per tahun
                  menjadi {formatNumberID(financials.production.cbgTon, 0)} ton Compressed Biogas (CBG).
                </p>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-white/10 bg-[#132847]/50">
              <div className="aspect-[4/3] w-full overflow-hidden bg-navy-950">
                <img
                  src="/src/assets/images/rdf_pellets_fuel_1797313224053.jpg"
                  alt="Sampel RDF pellets serta fraksi pemulihan logam ferrous, non-ferrous, dan polimer"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <p className="text-xs text-amber-300 mb-1">Material Recovery · RDF & Daur Ulang</p>
                <h4 className="font-display font-semibold text-white text-base">
                  Produksi RDF & Komoditas Daur Ulang Industri
                </h4>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  Menghasilkan {formatNumberID(financials.production.rdfTon, 0)} ton RDF serta material
                  LDPE, PVC, Ferrous, dan Non-Ferrous yang siap disalurkan ke industri offtaker.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. KAPASITAS & PRODUKSI */}
      <section id="kapasitas-produksi" className="py-16 lg:py-24 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-emerald-700 mb-2">
                03. Kapasitas dan Produksi <span aria-hidden="true">·</span> Estimasi Mass Balance
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                Estimasi Produksi Tahunan ({formatNumberID(financials.annualWasteTon, 0)} Ton Input)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Status Data: Estimasi mass balance · Perlu validasi teknis & uji komposisi feedstock
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-stretch">
            {/* Table */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-navy-900 text-white text-xs">
                    <tr>
                      <th className="text-left font-semibold px-5 py-3.5">Fraksi / Output</th>
                      <th className="text-right font-semibold px-5 py-3.5">Volume Tahunan</th>
                      <th className="text-left font-semibold px-5 py-3.5">Klasifikasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {productionRows.map((row) => (
                      <tr key={row.name} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-navy-900">{row.name}</p>
                          <p className="text-xs text-slate-500">{row.role}</p>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-semibold text-navy-900 tabular-nums whitespace-nowrap">
                          {formatNumberID(row.ton, 0)} ton
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {row.classification}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-4 bg-amber-50 border-t border-amber-200 flex items-start gap-3">
                <Info className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 leading-relaxed">
                  <strong>Catatan Teknis:</strong> Hasil produksi di atas merupakan estimasi berdasarkan
                  perhitungan <em>mass balance</em> pada kapasitas {formatNumberID(financials.annualWasteTon, 0)}{' '}
                  ton/tahun dan <strong>perlu validasi teknis serta pengujian kualitas feedstock</strong> di
                  lokasi proyek.
                </p>
              </div>
            </div>

            {/* Chart */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
              <div className="mb-4">
                <h3 className="font-display font-semibold text-navy-900 text-base">
                  Distribusi Volume Keluaran Tahunan (Ton / Tahun)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Perbandingan volume fraksi organik ke fermentor, RDF, CBG, dan material daur ulang.
                </p>
              </div>
              <div className="flex-1 min-h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 8, right: 24, left: 20, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickFormatter={(v) => formatNumberID(Number(v), 0)}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={135}
                      tick={{ fontSize: 11, fill: '#0F172A' }}
                    />
                    <Tooltip
                      formatter={(val: unknown) => [`${formatNumberID(Number(val), 0)} ton/tahun`, 'Estimasi Produksi']}
                      contentStyle={{
                        backgroundColor: '#0B192C',
                        borderColor: '#1E3A63',
                        borderRadius: '8px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="ton" radius={[0, 6, 6, 0]}>
                      {chartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

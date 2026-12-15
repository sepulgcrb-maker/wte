import { ArrowRight, CheckCircle2, FileDown, Presentation } from 'lucide-react';
import type { ComputedFinancials, ProjectConfig } from '../types/project';
import { formatNumberID } from '../utils/financialEngine';
import { CountUpNumber } from './CountUpNumber';

interface HeroAndOverviewProps {
  config: ProjectConfig;
  financials: ComputedFinancials;
  onOpenInvestorDeck: () => void;
  onDownloadProposalPdf: () => void;
  onRequestPartnership: () => void;
}

const PROJECT_SCOPES = [
  {
    code: '01',
    title: 'Pengadaan Mesin OGB',
    detail: 'Paket mesin pemilahan dan pengolahan sampah mekanikal-biologis berkapasitas 300 TPD.',
  },
  {
    code: '02',
    title: 'Pembangunan Konstruksi Sipil',
    detail: 'Struktur bangunan pabrik, area penerimaan, fondasi reaktor, dan fasilitas pengendalian bau.',
  },
  {
    code: '03',
    title: 'Infrastruktur Fasilitas',
    detail: 'Sistem utilitas listrik, pengolahan air proses, jalan akses internal, dan sistem keselamatan industri.',
  },
  {
    code: '04',
    title: 'Pengadaan 40 Unit Compactor Truck',
    detail: 'Armada angkutan sampah terdedikasi untuk mendukung layanan pengangkutan Pemda secara terpisah.',
  },
  {
    code: '05',
    title: 'Instalasi & Commissioning',
    detail: 'Pemasangan peralatan, integrasi kendali otomatis, dan pengujian bertahap hingga operasi komersial.',
  },
  {
    code: '06',
    title: 'Modal Kerja Operasional',
    detail: 'Cadangan modal kerja 12 bulan untuk menjamin kesinambungan operasi sejak Tahun 1.',
  },
];

export function HeroAndOverview({
  config,
  financials,
  onOpenInvestorDeck,
  onDownloadProposalPdf,
  onRequestPartnership,
}: HeroAndOverviewProps) {
  const capacityTpd = financials.annualWasteTon / config.operations.operatingDays;

  return (
    <>
      {/* 1. HERO SECTION */}
      <section id="home" className="relative bg-[#06101E] text-white overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_wte_facility_1797313224167.jpg"
            alt="Fasilitas Pengolahan Sampah Terpadu Waste-to-Energy 300 TPD PT Foresyndo Global Indonesia"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06101E] via-[#0B192C]/88 to-[#0B192C]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#06101E] via-transparent to-[#06101E]/40" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-16 lg:pt-24 lg:pb-20">
          <div className="max-w-3xl">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-emerald-300 mb-4">
              {config.company.companyName} <span aria-hidden="true">·</span> {config.company.headquarters} <span aria-hidden="true">·</span> Data Dasar Proyek
            </p>

            <h1
              className="font-display font-extrabold tracking-tight text-white leading-[1.08] mb-4"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)', textWrap: 'balance' }}
            >
              TRANSFORMING WASTE INTO ENERGY
            </h1>

            <p className="font-display text-lg sm:text-xl font-semibold text-amber-300 mb-5">
              Integrated Waste Management and Renewable Energy Project – {formatNumberID(capacityTpd, 0)} TPD
            </p>

            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl mb-8">
              {config.company.companyName} menghadirkan solusi pengolahan sampah terpadu berkapasitas{' '}
              {formatNumberID(capacityTpd, 0)} ton per hari melalui teknologi pemulihan material, pengolahan
              organik, produksi Compressed Biogas, Refuse Derived Fuel, dan material daur ulang.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenInvestorDeck}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Presentation className="h-4 w-4" />
                Investor Presentation
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onDownloadProposalPdf}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                Download Proposal PDF
              </button>
              <button
                type="button"
                onClick={onRequestPartnership}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-transparent hover:bg-white/10 border border-amber-400/50 text-amber-200 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Request Partnership
              </button>
            </div>
          </div>

          {/* 4-Column Full-Width Hero KPI Strip */}
          <div className="mt-14 pt-8 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div>
              <p className="text-xs font-medium text-slate-400 mb-1">Kapasitas Pengolahan</p>
              <p className="font-display text-3xl sm:text-4xl font-bold text-white tabular-nums">
                <CountUpNumber value={capacityTpd} decimals={0} suffix=" TPD" />
              </p>
              <p className="text-xs text-emerald-300 mt-1">300 TPD Processing Capacity</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400 mb-1">Volume Tahunan</p>
              <p className="font-display text-3xl sm:text-4xl font-bold text-white tabular-nums">
                <CountUpNumber value={financials.annualWasteTon} decimals={0} suffix=" Ton" />
              </p>
              <p className="text-xs text-emerald-300 mt-1">99,000 Ton Annual Processing</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400 mb-1">Hari Operasi</p>
              <p className="font-display text-3xl sm:text-4xl font-bold text-white tabular-nums">
                <CountUpNumber value={config.operations.operatingDays} decimals={0} suffix=" Hari" />
              </p>
              <p className="text-xs text-emerald-300 mt-1">330 Operating Days / Tahun</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400 mb-1">Horizon Proyeksi</p>
              <p className="font-display text-3xl sm:text-4xl font-bold text-white tabular-nums">
                <CountUpNumber value={config.operations.projectionYears} decimals={0} suffix=" Tahun" />
              </p>
              <p className="text-xs text-amber-300 mt-1">20 Years Financial Projection</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PROJECT OVERVIEW */}
      <section id="tentang-proyek" className="py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Column: Profile & Technical Parameters */}
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-2">
                  01. Tentang Proyek <span aria-hidden="true">·</span> Data Dasar
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight mb-4">
                  Profil Proyek Infrastruktur WTE {formatNumberID(capacityTpd, 0)} TPD
                </h2>
                <p className="text-slate-600 leading-relaxed mb-8">
                  Dirancang sebagai fasilitas pengolahan sampah perkotaan berskala industri untuk
                  mendukung Pemerintah Daerah dalam mengurangi beban TPA sekaligus menghasilkan energi
                  terbarukan dan komoditas industri bernilai ekonomi.
                </p>

                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
                  <dl className="divide-y divide-slate-200 text-sm">
                    <div className="grid grid-cols-2 px-5 py-3.5">
                      <dt className="text-slate-500 font-medium">Nama Proyek</dt>
                      <dd className="text-navy-900 font-semibold text-right">WTE {formatNumberID(capacityTpd, 0)} TPD</dd>
                    </div>
                    <div className="grid grid-cols-2 px-5 py-3.5">
                      <dt className="text-slate-500 font-medium">Developer</dt>
                      <dd className="text-navy-900 font-semibold text-right">{config.company.companyName}</dd>
                    </div>
                    <div className="grid grid-cols-2 px-5 py-3.5">
                      <dt className="text-slate-500 font-medium">Kapasitas Harian</dt>
                      <dd className="text-navy-900 font-semibold text-right tabular-nums">
                        {formatNumberID(capacityTpd, 0)} ton/hari
                      </dd>
                    </div>
                    <div className="grid grid-cols-2 px-5 py-3.5">
                      <dt className="text-slate-500 font-medium">Hari Operasi</dt>
                      <dd className="text-navy-900 font-semibold text-right tabular-nums">
                        {formatNumberID(config.operations.operatingDays, 0)} hari/tahun
                      </dd>
                    </div>
                    <div className="grid grid-cols-2 px-5 py-3.5">
                      <dt className="text-slate-500 font-medium">Jam Operasi</dt>
                      <dd className="text-navy-900 font-semibold text-right tabular-nums">
                        {formatNumberID(config.operations.operatingHoursPerDay, 0)} jam/hari
                      </dd>
                    </div>
                    <div className="grid grid-cols-2 px-5 py-3.5 bg-white">
                      <dt className="text-slate-700 font-semibold">Kapasitas Tahunan</dt>
                      <dd className="text-emerald-700 font-bold text-right tabular-nums">
                        {formatNumberID(financials.annualWasteTon, 0)} ton/tahun
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>

            {/* Right Column: Industrial Plant & Fleet Visuals */}
            <div className="lg:col-span-6 grid sm:grid-cols-2 gap-4 items-stretch">
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex flex-col">
                <div className="aspect-[4/3] w-full overflow-hidden bg-navy-900">
                  <img
                    src="/assets/aistudio/Screenshot_2026-12-15_131410_8277c04b.jpg"
                    alt="Mesin pemilahan sampah otomatis OGB dan lini pengolahan terpadu"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 bg-white flex-1">
                  <p className="text-xs text-slate-500 mb-1">Fasilitas Mekanikal · Lini Utama</p>
                  <h3 className="font-display font-semibold text-navy-900 text-sm">
                    Sistem Pemilahan & Pengolahan OGB
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Pemisahan fraksi organik, RDF, plastik LDPE/PVC, serta logam ferrous dan non-ferrous.
                  </p>
                </div>
              </div>

              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex flex-col">
                <div className="aspect-[4/3] w-full overflow-hidden bg-navy-900">
                  <img
                    src="/assets/aistudio/Gemini_Generated_Image_w2rfj7w2rfj7w2rf_119e9f69.jpeg"
                    alt="Armada 40 unit compactor truck untuk pengangkutan sampah terpadu"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 bg-white flex-1">
                  <p className="text-xs text-slate-500 mb-1">Logistik Pengumpulan · 40 Unit</p>
                  <h3 className="font-display font-semibold text-navy-900 text-sm">
                    Armada Compactor Truck Terpadu
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Mendukung kontrak jasa angkut Pemda secara terpisah guna memastikan pasokan harian terjaga.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Lingkup Proyek */}
          <div className="mt-14 pt-12 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-1">Lingkup Pekerjaan Utama</p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-navy-900">
                  Enam Pilar Implementasi Proyek WTE 300 TPD
                </h3>
              </div>
              <p className="text-xs text-slate-500">Klasifikasi: Data dasar struktur investasi proyek</p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {PROJECT_SCOPES.map((item) => (
                <div
                  key={item.code}
                  className="p-5 rounded-xl border border-slate-200 bg-white hover:border-emerald-500/60 transition-colors"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs font-semibold text-emerald-700">{item.code}.</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <h4 className="font-display font-semibold text-navy-900 text-base mb-1.5">{item.title}</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

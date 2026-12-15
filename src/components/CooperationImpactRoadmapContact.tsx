import { useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Building2,
  CheckCircle2,
  Landmark,
  Leaf,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  COOPERATION_PARTIES,
  IMPLEMENTATION_PHASES,
} from '../data/defaultProjectData';
import type { PartnershipRequest, ProjectConfig } from '../types/project';

interface CooperationImpactRoadmapContactProps {
  config: ProjectConfig;
  onPartnershipSubmitted?: (entry: PartnershipRequest) => void;
}

const ENVIRONMENTAL_GOALS = [
  {
    code: '01',
    title: 'Mengurangi Sampah ke TPA',
    desc: 'Mengalihkan sampah perkotaan dari pembuangan terbuka menuju sistem pemilahan dan pengolahan terpadu 300 TPD.',
  },
  {
    code: '02',
    title: 'Mengoptimalkan Pemulihan Material',
    desc: 'Memulihkan fraksi plastik LDPE, PVC, logam ferrous, dan non-ferrous untuk kembali masuk ke rantai nilai industri.',
  },
  {
    code: '03',
    title: 'Menghasilkan Energi Alternatif',
    desc: 'Memproduksi Compressed Biogas (CBG) dari fraksi organik dan Refuse Derived Fuel (RDF) sebagai energi alternatif.',
  },
  {
    code: '04',
    title: 'Mendukung Ekonomi Sirkular',
    desc: 'Mengubah paradigma pengelolaan sampah dari kumpul-angkut-buang menjadi pemanfaatan sumber daya berkelanjutan.',
  },
  {
    code: '05',
    title: 'Menciptakan Lapangan Pekerjaan',
    desc: 'Membuka peluang kerja operasional pabrik, teknisi pemeliharaan, serta pengemudi dan tim logistik armada 40 truk.',
  },
  {
    code: '06',
    title: 'Mendukung Pengurangan Emisi',
    desc: 'Menangkap biogas melalui sistem Anaerobic Digestion tertutup untuk mengurangi pelepasan gas metana liar dari pembusukan organik.',
  },
];

export function CooperationImpactRoadmapContact({
  config,
  onPartnershipSubmitted,
}: CooperationImpactRoadmapContactProps) {
  const [selectedPartyId, setSelectedPartyId] = useState<string>('spv');
  const [activePhaseIndex, setActivePhaseIndex] = useState<number>(0);

  // Partnership Form State
  const [organizationName, setOrganizationName] = useState('');
  const [stakeholderType, setStakeholderType] = useState<PartnershipRequest['stakeholderType']>(
    'Pemerintah Daerah'
  );
  const [contactPerson, setContactPerson] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [interestFocus, setInterestFocus] = useState('Kerja Sama Pengolahan Sampah & SPV');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedEntry, setSubmittedEntry] = useState<PartnershipRequest | null>(null);

  const selectedParty =
    COOPERATION_PARTIES.find((p) => p.id === selectedPartyId) ?? COOPERATION_PARTIES[2];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!organizationName.trim() || !contactPerson.trim() || !email.trim() || !message.trim()) {
      setSubmitError('Mohon lengkapi nama instansi/perusahaan, nama kontak, email, dan pesan.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setSubmitError('Format alamat email tidak valid.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/partnerships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationName,
          stakeholderType,
          contactPerson,
          roleTitle,
          email,
          phone,
          interestFocus,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengirim permintaan kemitraan.');
      }
      setSubmittedEntry(data as PartnershipRequest);
      onPartnershipSubmitted?.(data as PartnershipRequest);
      setOrganizationName('');
      setContactPerson('');
      setRoleTitle('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim formulir.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* 7. COOPERATION SCHEME */}
      <section id="skema-kerjasama" className="py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-semibold text-emerald-700 mb-2">
                08. Skema Kerja Sama <span aria-hidden="true">·</span> Tata Kelola SPV
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                Struktur Kemitraan Pemerintah Daerah, BUMD, Investor & Developer
              </h2>
            </div>
            <p className="text-xs text-slate-500 max-w-md">
              Seluruh skema kerja sama memerlukan perjanjian resmi dan persetujuan masing-masing pihak
              sebelum Financial Closing.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-stretch">
            {/* Visual Cooperation Hierarchy Diagram */}
            <div className="lg:col-span-6 p-6 sm:p-8 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center">
              <div className="w-full max-w-md space-y-2">
                {/* Node 1: Pemda */}
                <button
                  type="button"
                  onClick={() => setSelectedPartyId('pemda')}
                  className={`w-full p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    selectedPartyId === 'pemda'
                      ? 'bg-navy-900 text-white border-navy-900 shadow-md'
                      : 'bg-white text-navy-900 border-slate-300 hover:border-navy-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm">PEMERINTAH DAERAH</span>
                    <Landmark className="h-4 w-4 text-emerald-500" />
                  </div>
                  <p
                    className={`text-xs mt-1 ${
                      selectedPartyId === 'pemda' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Kebijakan · Pasokan Sampah · Perizinan · Layanan Pengolahan
                  </p>
                </button>

                <div className="flex justify-center py-0.5 text-emerald-600">
                  <ArrowDown className="h-5 w-5" />
                </div>

                {/* Node 2: BUMD */}
                <button
                  type="button"
                  onClick={() => setSelectedPartyId('bumd')}
                  className={`w-full p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    selectedPartyId === 'bumd'
                      ? 'bg-navy-900 text-white border-navy-900 shadow-md'
                      : 'bg-white text-navy-900 border-slate-300 hover:border-navy-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm">BUMD / MITRA PEMERINTAH</span>
                    <Building2 className="h-4 w-4 text-emerald-500" />
                  </div>
                  <p
                    className={`text-xs mt-1 ${
                      selectedPartyId === 'bumd' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Mitra Strategis Pemerintah · Partisipasi SPV · Pengawasan Tata Kelola
                  </p>
                </button>

                <div className="flex justify-center py-0.5 text-emerald-600">
                  <ArrowDown className="h-5 w-5" />
                </div>

                {/* Central Node: SPV */}
                <button
                  type="button"
                  onClick={() => setSelectedPartyId('spv')}
                  className={`w-full p-5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    selectedPartyId === 'spv'
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-md'
                      : 'bg-emerald-50 text-navy-900 border-emerald-500 hover:bg-emerald-100/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-extrabold text-base">
                      SPECIAL PURPOSE VEHICLE (SPV)
                    </span>
                    <ShieldCheck
                      className={`h-5 w-5 ${
                        selectedPartyId === 'spv' ? 'text-amber-300' : 'text-emerald-700'
                      }`}
                    />
                  </div>
                  <p
                    className={`text-xs mt-1 ${
                      selectedPartyId === 'spv' ? 'text-emerald-100' : 'text-slate-700'
                    }`}
                  >
                    Pemilik &amp; Pengelola Proyek · Pengelolaan Kontrak · Operasi · Distribusi Dividen
                  </p>
                </button>

                <div className="flex justify-center py-0.5 text-amber-600">
                  <ArrowUp className="h-5 w-5" />
                </div>

                {/* Node 4: Investor */}
                <button
                  type="button"
                  onClick={() => setSelectedPartyId('investor')}
                  className={`w-full p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    selectedPartyId === 'investor'
                      ? 'bg-navy-900 text-white border-navy-900 shadow-md'
                      : 'bg-white text-navy-900 border-slate-300 hover:border-navy-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm">INVESTOR</span>
                    <Briefcase className="h-4 w-4 text-amber-500" />
                  </div>
                  <p
                    className={`text-xs mt-1 ${
                      selectedPartyId === 'investor' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Pendanaan Investasi · Pengadaan Peralatan · Konstruksi &amp; Modal Kerja
                  </p>
                </button>

                <div className="flex justify-center py-0.5 text-amber-600">
                  <ArrowUp className="h-5 w-5" />
                </div>

                {/* Node 5: Developer */}
                <button
                  type="button"
                  onClick={() => setSelectedPartyId('developer')}
                  className={`w-full p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    selectedPartyId === 'developer'
                      ? 'bg-navy-900 text-white border-navy-900 shadow-md'
                      : 'bg-white text-navy-900 border-slate-300 hover:border-navy-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm">
                      DEVELOPER ({config.company.companyName})
                    </span>
                    <Users className="h-4 w-4 text-amber-500" />
                  </div>
                  <p
                    className={`text-xs mt-1 ${
                      selectedPartyId === 'developer' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Pengembangan Proyek · Koordinasi Teknologi · Persiapan Konstruksi &amp; Komersial
                  </p>
                </button>
              </div>
            </div>

            {/* Role Breakdown Panel */}
            <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-8 rounded-2xl border border-slate-200 bg-white">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-2">
                  Peran &amp; Tanggung Jawab Terpilih <span aria-hidden="true">·</span> {selectedParty.tier}
                </p>
                <h3 className="font-display text-2xl font-bold text-navy-900 mb-1">
                  {selectedParty.title}
                </h3>
                <p className="text-sm text-slate-500 mb-6">{selectedParty.roleTag}</p>

                <ul className="space-y-3.5 mb-8">
                  {selectedParty.responsibilities.map((resp) => (
                    <li key={resp} className="flex items-start gap-3">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-1" />
                      <span className="text-sm text-slate-700 leading-relaxed">{resp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-500 mb-3">
                  Pilih pihak lain pada diagram atau di bawah ini untuk meninjau peran:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {COOPERATION_PARTIES.map((party) => (
                    <button
                      key={party.id}
                      type="button"
                      onClick={() => setSelectedPartyId(party.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        selectedPartyId === party.id
                          ? 'bg-navy-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {party.id === 'spv'
                        ? 'SPV'
                        : party.id === 'pemda'
                          ? 'Pemerintah Daerah'
                          : party.id === 'bumd'
                            ? 'BUMD'
                            : party.id === 'investor'
                              ? 'Investor'
                              : 'Developer'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. IMPLEMENTATION ROADMAP */}
      <section id="roadmap" className="py-16 lg:py-24 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-emerald-700 mb-2">
                09. Implementation Roadmap <span aria-hidden="true">·</span> 8 Fase Terstruktur
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                Tahapan Pengembangan hingga Operasi Komersial
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Klik setiap fase untuk melihat lingkup pekerjaan dan dokumen keluaran utama.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {IMPLEMENTATION_PHASES.map((item, idx) => {
              const isActive = idx === activePhaseIndex;
              return (
                <button
                  key={item.phase}
                  type="button"
                  onClick={() => setActivePhaseIndex(idx)}
                  className={`text-left p-5 rounded-xl border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-navy-900 border-slate-200 hover:border-emerald-500'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`font-mono text-xs font-bold ${
                        isActive ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      {item.phase}
                    </span>
                    <span
                      className={`text-[11px] ${
                        isActive ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    >
                      {item.statusLabel}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base mb-1.5">{item.title}</h3>
                  <p
                    className={`text-xs leading-relaxed ${
                      isActive ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {item.scope}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="p-5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-emerald-700 font-semibold">
                {IMPLEMENTATION_PHASES[activePhaseIndex].phase} · Deliverable Utama
              </p>
              <p className="font-display font-bold text-navy-900 text-base mt-0.5">
                {IMPLEMENTATION_PHASES[activePhaseIndex].title} —{' '}
                {IMPLEMENTATION_PHASES[activePhaseIndex].deliverable}
              </p>
            </div>
            <p className="text-xs text-slate-500">
              Klasifikasi: {IMPLEMENTATION_PHASES[activePhaseIndex].statusLabel}
            </p>
          </div>
        </div>
      </section>

      {/* 9. ENVIRONMENTAL & SOCIAL IMPACT */}
      <section id="environmental-impact" className="py-16 lg:py-24 bg-[#0B192C] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-emerald-400 mb-2">
                10. Environmental &amp; Social Impact <span aria-hidden="true">·</span> Tujuan Keberlanjutan
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Dampak Lingkungan, Ekonomi Sirkular &amp; Manfaat Sosial
              </h2>
            </div>
            <p className="text-xs text-slate-300 max-w-md">
              Catatan Tata Kelola: Kuantifikasi pengurangan emisi dan tonase pengalihan TPA final akan
              ditetapkan melalui kajian AMDAL dan audit teknis terverifikasi.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {ENVIRONMENTAL_GOALS.map((goal) => (
              <div
                key={goal.code}
                className="p-6 rounded-xl bg-[#132847]/60 border border-white/10 hover:border-emerald-400/50 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-xs font-semibold text-emerald-300">
                    {goal.code}.
                  </span>
                  <Leaf className="h-4 w-4 text-emerald-400" />
                </div>
                <h3 className="font-display font-bold text-base text-white mb-2">{goal.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{goal.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. CONTACT & PARTNERSHIP REQUEST */}
      <section id="contact" className="py-16 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 items-start">
            {/* Contact Info */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-2">
                  11. Kontak &amp; Kemitraan Resmi
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight mb-3">
                  Diskusikan Peluang Investasi &amp; Kerja Sama Daerah
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Tim pengembang proyek {config.company.companyName} siap memfasilitasi paparan resmi
                  kepada Pemerintah Daerah, BUMD, dan investor institusional.
                </p>
              </div>

              <div className="p-6 rounded-xl border border-slate-200 bg-slate-50 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Building2 className="h-4 w-4 text-emerald-700 shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-navy-900">{config.company.companyName}</p>
                    <p className="text-xs text-slate-600">{config.company.representativeName}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-emerald-700 shrink-0 mt-1" />
                  <p className="text-slate-700">{config.company.headquarters}</p>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="h-4 w-4 text-emerald-700 shrink-0 mt-1" />
                  <a
                    href={`mailto:${config.company.email}`}
                    className="text-navy-900 font-medium hover:text-emerald-700"
                  >
                    {config.company.email}
                  </a>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="h-4 w-4 text-emerald-700 shrink-0 mt-1" />
                  <p className="text-slate-700 tabular-nums">{config.company.phone}</p>
                </div>
              </div>
            </div>

            {/* Partnership Inquiry Form */}
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-slate-200 bg-white">
              <h3 className="font-display text-xl font-bold text-navy-900 mb-1">
                Formulir Request Partnership / Jadwal Presentasi
              </h3>
              <p className="text-xs text-slate-500 mb-6">
                Pengajuan tersimpan langsung ke database portal dan dapat ditinjau melalui Admin Panel.
              </p>

              {submittedEntry ? (
                <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>Permintaan Kemitraan Berhasil Diterima ({submittedEntry.id})</span>
                  </div>
                  <p className="text-sm text-emerald-900">
                    Terima kasih, <strong>{submittedEntry.contactPerson}</strong> dari{' '}
                    <strong>{submittedEntry.organizationName}</strong>. Pengajuan kemitraan Anda telah
                    tercatat pada sistem kami.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedEntry(null)}
                    className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-600 cursor-pointer"
                  >
                    Kirim Pengajuan Lain
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Nama Instansi / Perusahaan *
                      </span>
                      <input
                        type="text"
                        required
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        placeholder="Contoh: Pemkab / PT Nusantara Energi"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Kategori Pemangku Kepentingan
                      </span>
                      <select
                        value={stakeholderType}
                        onChange={(e) =>
                          setStakeholderType(
                            e.target.value as PartnershipRequest['stakeholderType']
                          )
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="Pemerintah Daerah">Pemerintah Daerah</option>
                        <option value="BUMD">BUMD</option>
                        <option value="Investor Institusional">Investor Institusional</option>
                        <option value="Mitra Strategis">Mitra Strategis / Offtaker</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Nama Pejabat / Kontak *
                      </span>
                      <input
                        type="text"
                        required
                        value={contactPerson}
                        onChange={(e) => setContactPerson(e.target.value)}
                        placeholder="Nama lengkap"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Jabatan
                      </span>
                      <input
                        type="text"
                        value={roleTitle}
                        onChange={(e) => setRoleTitle(e.target.value)}
                        placeholder="Contoh: Kepala Dinas / Investment Director"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </label>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Email Resmi *
                      </span>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@instansi.go.id"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Nomor Telepon / WhatsApp
                      </span>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+62 812 ..."
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Fokus Kerja Sama
                    </span>
                    <select
                      value={interestFocus}
                      onChange={(e) => setInterestFocus(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="Kerja Sama Pengolahan Sampah & SPV">
                        Kerja Sama Pengolahan Sampah Pemda &amp; SPV
                      </option>
                      <option value="Partisipasi Pendanaan / Ekuitas Investor">
                        Partisipasi Pendanaan / Ekuitas Investor
                      </option>
                      <option value="Offtake Produk CBG / RDF / Material Daur Ulang">
                        Offtake Produk CBG / RDF / Material Daur Ulang
                      </option>
                      <option value="Jadwal Paparan Rapat Resmi">
                        Jadwal Paparan Rapat Resmi
                      </option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Pesan / Catatan *
                    </span>
                    <textarea
                      required
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tuliskan kebutuhan presentasi, ketersediaan lahan/pasokan sampah, atau pertanyaan investasi..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </label>

                  {submitError && (
                    <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                      {submitError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    {submitting ? 'Mengirim Pengajuan...' : 'Kirim Request Partnership'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

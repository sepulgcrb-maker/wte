import type { LegalDocumentCategory, ProjectConfig, ShaData, TermSheetData } from '../types/project';

export const DEFAULT_PROJECT_CONFIG: ProjectConfig = {
  company: {
    companyName: 'PT. FORESYNDO GLOBAL INDONESIA',
    projectName: 'INTEGRATED WASTE TO ENERGY PROJECT – 300 TPD',
    tagline: 'Transforming Municipal Waste into Renewable Energy & Industrial Value',
    logoText: 'FORESYNDO WTE',
    logoImageUrl: '/assets/aistudio/apple-touch-icon_8d8350ab.png',
    headquarters: 'Jakarta, Indonesia',
    email: 'investment@foresyndoglobal.co.id',
    phone: '+62 21 5790 3300',
    website: 'https://foresyndoglobalindonesia.my.id',
    representativeName: 'Direktorat Pengembangan Infrastruktur & Investasi',
    representativeTitle: 'Project Development & Strategic Partnerships',
  },
  operations: {
    capacityTpd: 300,
    operatingDays: 330,
    operatingHoursPerDay: 20,
    projectionYears: 20,
    contingencyRate: 0.1,
    workingCapitalMonths: 12,
  },
  yields: {
    baseAnnualWasteInput: 99000,
    cbgTon: 2739,
    rdfTon: 28332,
    ldpeTon: 6773,
    pvcTon: 478,
    ferrousTon: 288,
    nonFerrousTon: 953,
    organicToFermentorTon: 61011,
  },
  pricing: {
    pemdaTransportFeePerTon: 230000,
    tippingFeePerTon: 600000,
    cbgPricePerTon: 6000000,
    rdfPricePerTon: 400000,
    ldpePricePerTon: 1700000,
    pvcPricePerTon: 1200000,
    ferrousPricePerTon: 2000000,
    nonFerrousPricePerTon: 6400000,
  },
  capex: {
    ogbMachineryAfterDiscount: 289557924250,
    civilConstruction: 116000000000,
    fleet40Units: 37000000000,
    engineeringAndPermitting: 8686737727.5,
  },
  opex: {
    mainLineElectricity: 12870000000,
    adElectricity: 2494800000,
    plantLabor: 6091200000,
    plantMaintenance: 8686737727.5,
    consumablesAdminInsurance: 3000000000,
    truckDrivers: 2030400000,
    fleetFuel: 891000000,
    fleetMaintenance: 1850000000,
    fleetAdminSupport: 500000000,
  },
  cashflowRules: {
    year1RevenueFactor: 0.7,
    year1OpexFactor: 0.9,
    steadyRevenueFactor: 1.0,
    steadyOpexFactor: 1.0,
    returnWorkingCapitalFinalYear: true,
  },
  updatedAt: '2026-12-14T00:00:00.000Z',
};

export const IMPLEMENTATION_PHASES = [
  {
    phase: 'PHASE 1',
    title: 'Feasibility Study',
    scope: 'Studi kelayakan teknis, analisis komposisi sampah, neraca massa, dan pemodelan finansial proyek 300 TPD.',
    deliverable: 'Dokumen FS & Kajian Tekno-Ekonomi',
    statusLabel: 'Perlu validasi lapangan',
  },
  {
    phase: 'PHASE 2',
    title: 'Land and Permitting',
    scope: 'Penetapan lahan, sinkronisasi tata ruang Pemda, AMDAL/UKL-UPL, dan perizinan berusaha sesuai kewenangan.',
    deliverable: 'Persetujuan Lahan & Paket Perizinan',
    statusLabel: 'Data kontraktual (dalam proses)',
  },
  {
    phase: 'PHASE 3',
    title: 'Financial Closing',
    scope: 'Pembentukan Special Purpose Vehicle (SPV), penandatanganan perjanjian kerja sama Pemda/BUMD, dan komitmen pendanaan.',
    deliverable: 'Akta SPV, PKS & Financial Close',
    statusLabel: 'Asumsi simulasi',
  },
  {
    phase: 'PHASE 4',
    title: 'Engineering and Procurement',
    scope: 'Detail engineering design (DED), pemesanan paket mesin OGB, reaktor AD, dan pengadaan 40 unit compactor truck.',
    deliverable: 'DED & Kontrak Pengadaan Mesin/Armada',
    statusLabel: 'Data dasar',
  },
  {
    phase: 'PHASE 5',
    title: 'Civil Construction',
    scope: 'Pekerjaan sipil fondasi, gedung penerimaan dan pemilahan, area fermentor AD, infrastruktur utilitas, dan area armada.',
    deliverable: 'Bangunan Pabrik & Infrastruktur Sipil',
    statusLabel: 'Data dasar',
  },
  {
    phase: 'PHASE 6',
    title: 'Equipment Installation',
    scope: 'Instalasi mekanikal-elektrikal lini pemilahan OGB, sistem Anaerobic Digestion, upgrading CBG, dan lini RDF.',
    deliverable: 'Mechanical Completion',
    statusLabel: 'Data dasar',
  },
  {
    phase: 'PHASE 7',
    title: 'Commissioning',
    scope: 'Uji fungsi tanpa beban, uji beban bertahap (ramp-up Tahun 1 target 70%), kalibrasi kualitas CBG, RDF, dan material recovery.',
    deliverable: 'Berita Acara Commissioning & Uji Mutu',
    statusLabel: 'Asumsi simulasi',
  },
  {
    phase: 'PHASE 8',
    title: 'Commercial Operation',
    scope: 'Operasi komersial penuh 300 TPD (330 hari/tahun, 20 jam/hari), penyaluran produk energi/material, dan layanan Pemda.',
    deliverable: 'Commercial Operation Date (COD)',
    statusLabel: 'Asumsi simulasi',
  },
];

export const COOPERATION_PARTIES = [
  {
    id: 'pemda',
    title: 'PEMERINTAH DAERAH',
    roleTag: 'Regulator & Pemberi Layanan Publik',
    tier: 'Pemerintah',
    responsibilities: [
      'Dukungan kebijakan daerah dan tata kelola persampahan.',
      'Pengaturan dan kepastian pasokan sampah sesuai skema perjanjian.',
      'Dukungan perizinan sesuai kewenangan Pemerintah Daerah.',
      'Kerja sama layanan pengolahan sampah (tipping fee) dan layanan pengangkutan terpisah.',
    ],
  },
  {
    id: 'bumd',
    title: 'BUMD / MITRA PEMERINTAH',
    roleTag: 'Mitra Strategis Daerah',
    tier: 'Pemerintah',
    responsibilities: [
      'Bertindak sebagai mitra strategis Pemerintah Daerah dalam pelaksanaan proyek.',
      'Partisipasi kelembagaan dalam struktur Special Purpose Vehicle (SPV).',
      'Pengawasan tata kelola layanan publik dan keterpaduan operasional daerah.',
    ],
  },
  {
    id: 'spv',
    title: 'SPECIAL PURPOSE VEHICLE (SPV)',
    roleTag: 'Entitas Pemilik & Pengelola Proyek',
    tier: 'Inti',
    responsibilities: [
      'Pemilik dan pengelola resmi aset serta proyek WTE 300 TPD.',
      'Pengelolaan seluruh kontrak layanan Pemda, offtake CBG/RDF, dan mitra operasional.',
      'Pengoperasian fasilitas pengolahan sampah dan armada angkut secara terpadu.',
      'Distribusi dividen kepada para pemegang saham sesuai perjanjian SPV.',
    ],
  },
  {
    id: 'investor',
    title: 'INVESTOR',
    roleTag: 'Penyedia Modal & Pendanaan',
    tier: 'Swasta',
    responsibilities: [
      'Pendanaan investasi proyek sesuai struktur permodalan yang disepakati.',
      'Pembiayaan pengadaan peralatan utama (OGB) dan armada angkut.',
      'Pendanaan konstruksi sipil dan modal kerja operasional 12 bulan sesuai komitmen.',
    ],
  },
  {
    id: 'developer',
    title: 'DEVELOPER (PT. FORESYNDO GLOBAL INDONESIA)',
    roleTag: 'Pengembang & Koordinator Teknis',
    tier: 'Swasta',
    responsibilities: [
      'Pengembangan proyek secara menyeluruh dari studi hingga kesiapan operasi.',
      'Koordinasi teknologi pemilahan material, Anaerobic Digestion, dan produksi energi.',
      'Persiapan konstruksi, engineering, dan sinkronisasi perizinan teknis.',
      'Pengembangan komersial offtake CBG/RDF/daur ulang serta koordinasi implementasi.',
    ],
  },
];

export const RISK_MITIGATION_MATRIX = [
  {
    risk: 'Kualitas & Kontinuitas Pasokan Sampah (Feedstock)',
    impact: 'Tinggi',
    classification: 'Perlu validasi',
    mitigation:
      'Pengaturan pasokan sampah melalui perjanjian kerja sama Pemerintah Daerah serta validasi komposisi mass balance sebelum Financial Close.',
  },
  {
    risk: 'Penyerapan Produk Energi & Material (CBG, RDF, Daur Ulang)',
    impact: 'Sedang–Tinggi',
    classification: 'Asumsi simulasi',
    mitigation:
      'Pengembangan perjanjian offtake dengan industri pengguna RDF/CBG dan agregator material daur ulang sejak fase pra-konstruksi.',
  },
  {
    risk: 'Kesiapan Ramp-Up Operasi Tahun Pertama',
    impact: 'Sedang',
    classification: 'Asumsi simulasi',
    mitigation:
      'Model keuangan telah memperhitungkan faktor operasi Tahun 1 sebesar 70% dan OPEX 90% serta cadangan modal kerja 12 bulan.',
  },
  {
    risk: 'Kenaikan Biaya Konstruksi & Peralatan (CAPEX Overrun)',
    impact: 'Sedang',
    classification: 'Data dasar',
    mitigation:
      'Penyediaan cadangan Contingency sebesar 10% (Rp45,12 Miliar) dan kontrak pengadaan paket mesin OGB dengan struktur harga terukur.',
  },
  {
    risk: 'Kepatuhan Regulasi, Perizinan & Tata Kelola SPV',
    impact: 'Sedang',
    classification: 'Data kontraktual',
    mitigation:
      'Partisipasi BUMD dalam SPV untuk pengawasan tata kelola dan koordinasi perizinan terstruktur bersama Pemerintah Daerah.',
  },
];

export const TERM_SHEET_BINDING_MATRIX = [
  {
    clause: 'Pasal 1–4: Struktur Kepemilikan SPV, Kontribusi Modal & Parameter Komersial',
    nature: 'Tidak Mengikat (Non-Binding)',
    explanation:
      'Merupakan pokok kesepakatan awal sebagai acuan penyusunan perjanjian definitif dan tunduk pada hasil due diligence.',
  },
  {
    clause: 'Pasal 5: Kebijakan Dividen (60% / 40%) & Tata Kelola Dasar',
    nature: 'Tidak Mengikat (Non-Binding)',
    explanation:
      'Akan dituangkan secara mengikat ke dalam Anggaran Dasar SPV dan Shareholders Agreement (SHA).',
  },
  {
    clause: 'Pasal 6: Kerahasiaan (Confidentiality / NDA) & Eksklusivitas Penjajakan',
    nature: 'Mengikat (Binding)',
    explanation:
      'Berlaku mengikat sejak penandatanganan Term Sheet untuk melindungi data teknis, finansial, dan komersial para pihak.',
  },
  {
    clause: 'Pasal 7: Hukum yang Berlaku & Penyelesaian Sengketa Awal',
    nature: 'Mengikat (Binding)',
    explanation:
      'Tunduk pada hukum Republik Indonesia; setiap sengketa penafsiran Term Sheet diselesaikan secara musyawarah atau BANI.',
  },
];

export const TERM_SHEET_GOVERNANCE_RULES = [
  {
    title: '1. Hak & Kewajiban Pemegang Saham',
    items: [
      'BUMD (8% permanen): Memperoleh hak atas dividen 8% dari alokasi dividen, hak informasi laporan keuangan & operasional, serta pengawasan keselarasan layanan publik daerah.',
      'Investor (62% permanen): Menyediakan setoran modal pengadaan mesin WTE, konstruksi sipil/infrastruktur, dan modal kerja; berhak atas 62% dari alokasi dividen serta kursi mayoritas pada Dewan Komisaris/Direksi sesuai SHA.',
      'Developer — PT Foresyndo Global Indonesia (30% permanen): Melaksanakan pengembangan proyek, koordinasi teknologi, persiapan konstruksi, pengembangan komersial offtake, dan pengawasan implementasi; berhak atas 30% dari alokasi dividen.',
    ],
  },
  {
    title: '2. Komposisi Direksi & Dewan Komisaris SPV',
    items: [
      'Direksi mengelola operasional harian proyek WTE 300 TPD dengan representasi Direktur Utama/Operasional yang memiliki kompetensi teknis & komersial (diusulkan oleh Developer/Investor sesuai SHA).',
      'Dewan Komisaris menjalankan fungsi pengawasan tata kelola dan kepatuhan dengan keterwakilan unsur Investor, Developer, dan BUMD.',
    ],
  },
  {
    title: '3. Hak Suara (Voting Rights) & Reserved Matters',
    items: [
      'Setiap saham memiliki satu hak suara sah dalam Rapat Umum Pemegang Saham (RUPS) sesuai peraturan perseroan terbatas.',
      'Reserved Matters (wajib persetujuan khusus para pemegang saham utama): perubahan Anggaran Dasar SPV, penerbitan saham baru/dilusi kepemilikan permanen, penjualan/penjaminan aset inti fasilitas WTE, pengajuan pinjaman di atas ambang batas, perubahan kontrak Pemda, dan penetapan pembagian dividen tahunan.',
    ],
  },
  {
    title: '4. Mekanisme Pendanaan, Audit & Transparansi Laporan Keuangan',
    items: [
      'Penyetoran modal Investor dilakukan bertahap (tranche) ke rekening khusus proyek (escrow/rekening SPV) berdasarkan pemenuhan syarat pendahuluan (Conditions Precedent) dan progres konstruksi/pengadaan.',
      'Laporan keuangan SPV wajib diaudit setiap tahun oleh Kantor Akuntan Publik (KAP) independen terdaftar dan disampaikan secara transparan kepada seluruh pemegang saham serta Pemerintah Daerah sesuai kewenangan.',
    ],
  },
  {
    title: '5. Penyelesaian Sengketa & Hukum yang Berlaku',
    items: [
      'Diatur dan ditafsirkan menurut hukum Negara Republik Indonesia (termasuk UU Perseroan Terbatas dan regulasi pengelolaan sampah/energi).',
      'Perselisihan diselesaikan terlebih dahulu melalui musyawarah mufakat selama 30 hari kalender; apabila belum tercapai kesepakatan, diselesaikan melalui arbitrase Badan Arbitrase Nasional Indonesia (BANI) atau pengadilan yang disepakati dalam perjanjian definitif.',
    ],
  },
];

export const DEFAULT_TERM_SHEET_DATA: TermSheetData = {
  documentNumber: 'TS-FGI-WTE300-2026/001',
  documentDate: '2026-12-14',
  status: 'Draft',
  machineDiscountPercent: 5,
  capitalItems: [
    {
      id: 'cap_machinery',
      label: 'Pengadaan Mesin dan Peralatan WTE (OGB setelah diskon 5%)',
      scope: 'Lini pemilahan OGB, reaktor Anaerobic Digestion, sistem upgrading CBG, dan unit RDF.',
      amount: 289557924250,
      bindingType: 'Non-Binding (Indikatif)',
    },
    {
      id: 'cap_civil',
      label: 'Konstruksi Sipil, Infrastruktur, Armada (40 Unit), Engineering & Contingency',
      scope: 'Pekerjaan sipil gedung pabrik, utilitas, armada 40 compactor truck, engineering/perizinan, serta contingency 10%.',
      amount: 206811203925.25,
      bindingType: 'Non-Binding (Indikatif)',
    },
    {
      id: 'cap_wc',
      label: 'Modal Kerja Proyek (12 Bulan Operasional)',
      scope: 'Cadangan modal kerja operasional pabrik dan armada untuk menjamin kesinambungan layanan tahun pertama.',
      amount: 38414137727.5,
      bindingType: 'Non-Binding (Indikatif)',
    },
  ],
  tranches: [
    {
      id: 'tr_1',
      trancheName: 'Tahap 1 — Pendirian/Penyesuaian SPV & Uang Muka Mesin',
      milestoneTrigger: 'Penandatanganan Shareholders Agreement (SHA), PKS Pemda, dan Financial Close',
      allocationPercent: 30,
      targetTimeline: 'Bulan 1–2 Pasca Financial Close',
    },
    {
      id: 'tr_2',
      trancheName: 'Tahap 2 — Pekerjaan Konstruksi Sipil & Pengapalan Mesin OGB',
      milestoneTrigger: 'Terbitnya Izin Mendirikan/PBG, kesiapan lahan, dan pengiriman mesin utama',
      allocationPercent: 40,
      targetTimeline: 'Bulan 3–8 Konstruksi',
    },
    {
      id: 'tr_3',
      trancheName: 'Tahap 3 — Pengadaan Armada (40 Unit) & Instalasi Mekanikal-Elektrikal',
      milestoneTrigger: 'Penyelesaian struktur sipil utama dan verifikasi progres instalasi pabrik',
      allocationPercent: 20,
      targetTimeline: 'Bulan 9–12 Instalasi',
    },
    {
      id: 'tr_4',
      trancheName: 'Tahap 4 — Commissioning & Setoran Modal Kerja Awal (12 Bulan)',
      milestoneTrigger: 'Uji fungsi (commissioning) dan kesiapan Commercial Operation Date (COD)',
      allocationPercent: 10,
      targetTimeline: 'Pra-COD',
    },
  ],
  stages: [
    {
      step: 1,
      title: 'Penandatanganan NDA',
      description: 'Perjanjian kerahasiaan data teknis, finansial, dan komersial antar para pihak.',
      completed: true,
    },
    {
      step: 2,
      title: 'Penandatanganan Term Sheet',
      description: 'Kesepakatan awal struktur kepemilikan SPV, kontribusi modal, dan parameter proyek.',
      completed: false,
    },
    {
      step: 3,
      title: 'Due diligence teknis, hukum, dan finansial',
      description: 'Validasi neraca massa feedstock, kajian hukum perizinan, dan audit model keuangan.',
      completed: false,
    },
    {
      step: 4,
      title: 'Persetujuan prinsip para pihak',
      description: 'Persetujuan internal komite investasi, direksi/komisaris, dan pemerintah daerah.',
      completed: false,
    },
    {
      step: 5,
      title: 'Penandatanganan Shareholders Agreement',
      description: 'Perjanjian definitif pemegang saham yang mengatur tata kelola, hak suara, dan dividen.',
      completed: false,
    },
    {
      step: 6,
      title: 'Pendirian atau penyesuaian SPV',
      description: 'Pengesahan akta badan hukum SPV dengan komposisi BUMD 8%, Investor 62%, Developer 30%.',
      completed: false,
    },
    {
      step: 7,
      title: 'Penandatanganan perjanjian kerja sama dengan Pemda',
      description: 'Kontrak layanan pengolahan (tipping fee) dan jasa angkut Pemda secara terpisah.',
      completed: false,
    },
    {
      step: 8,
      title: 'Financial Close dan pelaksanaan proyek',
      description: 'Pemenuhan syarat pencairan modal Tahap 1 dan dimulainya pengadaan serta konstruksi.',
      completed: false,
    },
  ],
  approvals: [
    {
      partyId: 'bumd',
      partyTitle: 'PIHAK I — BUMD / MITRA PEMERINTAH DAERAH (8% Saham Permanen)',
      sharePercent: 8,
      approvalStatus: 'Menunggu Tinjauan',
      signatoryName: '',
      signatoryTitle: 'Direktur Utama BUMD',
      entityName: 'BUMD Mitra Pemerintah Daerah',
      signedDate: '',
      remarks: 'Menunggu persetujuan prinsip dan telaah tata kelola daerah.',
    },
    {
      partyId: 'investor',
      partyTitle: 'PIHAK II — INVESTOR (62% Saham Permanen)',
      sharePercent: 62,
      approvalStatus: 'Menunggu Tinjauan',
      signatoryName: '',
      signatoryTitle: 'Managing Partner / Investment Director',
      entityName: 'Konsorsium / Entitas Investor',
      signedDate: '',
      remarks: 'Tunduk pada hasil uji tuntas teknis, hukum, dan finansial.',
    },
    {
      partyId: 'developer',
      partyTitle: 'PIHAK III — DEVELOPER (30% Saham Permanen)',
      sharePercent: 30,
      approvalStatus: 'Disetujui Secara Prinsip',
      signatoryName: 'Direksi PT. Foresyndo Global Indonesia',
      signatoryTitle: 'Direktur Pengembangan Proyek',
      entityName: 'PT. FORESYNDO GLOBAL INDONESIA',
      signedDate: '2026-12-14',
      remarks: 'Siap memfasilitasi due diligence teknis dan penyusunan perjanjian definitif.',
    },
  ],
  updatedAt: '2026-12-14T00:00:00.000Z',
};

export const DEFAULT_SHA_DATA: ShaData = {
  documentNumber: 'SHA-FGI-WTE300-2026/001',
  documentDate: '2026-12-14',
  spvName: 'PT. FORESYNDO ENERGI TERBARUKAN (SPV WTE 300 TPD)',
  status: 'Draft',
  parties: [
    {
      partyId: 'investor',
      partyLabel: 'PIHAK PERTAMA — INVESTOR (Pemegang Saham Mayoritas 62%)',
      sharePercent: 62,
      entityName: '[Nama Entitas / Konsorsium Investor]',
      legalBasisOrRegNumber: '[NIB / Akta Pendirian & SK Kemenkumham Investor]',
      domicileAddress: '[Alamat Resmi Domisili Hukum Investor]',
      signatoryName: '',
      signatoryTitle: 'Managing Partner / Direktur Utama',
      approvalStatus: 'Menunggu Tinjauan',
      signedDate: '',
      remarks: 'Identitas badan hukum final menunggu penutupan uji tuntas dan konfirmasi SPV.',
    },
    {
      partyId: 'developer',
      partyLabel: 'PIHAK KEDUA — DEVELOPER (30% Saham Permanen)',
      sharePercent: 30,
      entityName: 'PT. FORESYNDO GLOBAL INDONESIA',
      legalBasisOrRegNumber: 'Akta Perseroan & NIB Developer (Terdaftar)',
      domicileAddress: 'Jakarta, Indonesia',
      signatoryName: 'Direksi PT. Foresyndo Global Indonesia',
      signatoryTitle: 'Direktur Utama',
      approvalStatus: 'Disetujui Secara Prinsip',
      signedDate: '2026-12-14',
      remarks: 'Konsisten dengan Term Sheet; siap disesuaikan pasca finalisasi akta SPV.',
    },
    {
      partyId: 'bumd',
      partyLabel: 'PIHAK KETIGA — BUMD / MITRA PEMDA (8% Saham Permanen)',
      sharePercent: 8,
      entityName: '[Nama Resmi Badan Usaha Milik Daerah]',
      legalBasisOrRegNumber: '[Perda Pembentukan BUMD / Akta & NIB BUMD]',
      domicileAddress: '[Alamat Resmi BUMD di Wilayah Proyek]',
      signatoryName: '',
      signatoryTitle: 'Direktur Utama BUMD',
      approvalStatus: 'Menunggu Tinjauan',
      signedDate: '',
      remarks: 'Menunggu persetujuan DPRD/Kepala Daerah dan telaah Biro Hukum Pemda.',
    },
  ],
  clauses: [
    {
      articleNumber: 1,
      title: 'Identitas dan Kedudukan Para Pemegang Saham',
      reviewFlag: 'Perlu Pemeriksaan Hukum',
      legalReviewNote:
        '[PERLU PEMERIKSAAN HUKUM] Verifikasi akta pendirian, SK Kemenkumham, NIB, NPWP, dan kewenangan bertindak penandatangan masing-masing pihak (termasuk Perda penyertaan modal untuk BUMD).',
      consistencyRef: 'Term Sheet · Anggaran Dasar SPV · PKS Pemda',
      paragraphs: [
        '1.1. Perjanjian Pemegang Saham (Shareholders Agreement / "SHA") ini dibuat dan ditandatangani oleh dan antara: (a) Investor sebagai pemegang 62% saham SPV; (b) PT. Foresyndo Global Indonesia selaku Developer pemegang 30% saham SPV; dan (c) BUMD selaku mitra strategis Pemerintah Daerah pemegang 8% saham SPV.',
        '1.2. Para Pihak mendirikan atau menyesuaikan Perseroan Terbatas khusus proyek (Special Purpose Vehicle / "SPV") berdasarkan hukum Republik Indonesia untuk melaksanakan Proyek Integrated Waste to Energy berkapasitas 300 TPD dengan masa operasi 330 hari/tahun.',
        '1.3. Kedudukan dan peran operasional masing-masing pihak dalam SPV diselaraskan dengan Perjanjian Kerja Sama (PKS) Pemerintah Daerah mengenai pemisahan layanan jasa angkut Pemda (Rp230.000/ton) dan tipping fee pengolahan (Rp600.000/ton).',
      ],
    },
    {
      articleNumber: 2,
      title: 'Kepemilikan Saham Permanen',
      reviewFlag: 'Selaras Term Sheet',
      legalReviewNote:
        'Struktur permanen 62% Investor, 30% Developer, dan 8% BUMD mengunci kesepakatan pokok Term Sheet dan wajib dicantumkan dalam Anggaran Dasar SPV.',
      consistencyRef: 'Term Sheet Pasal A · Anggaran Dasar SPV',
      paragraphs: [
        '2.1. Komposisi kepemilikan saham SPV bersifat permanen sepanjang masa proyek dan konsesi dengan rasio tetap: Investor 62% (enam puluh dua persen), Developer PT. Foresyndo Global Indonesia 30% (tiga puluh persen), dan BUMD 8% (delapan persen), sehingga total mencapai 100%.',
        '2.2. Perubahan terhadap komposisi kepemilikan saham permanen tidak dapat dilakukan secara sepihak dan hanya sah apabila disetujui secara tertulis oleh seluruh Pemegang Saham (100% suara) melalui RUPS Luar Biasa serta dituangkan dalam perubahan Anggaran Dasar SPV.',
      ],
    },
    {
      articleNumber: 3,
      title: 'Hak dan Kewajiban Pemegang Saham',
      reviewFlag: 'Perlu Negosiasi & Pemeriksaan Hukum',
      legalReviewNote:
        '[PERLU NEGOSIASI & PEMERIKSAAN HUKUM] Perincian batas tanggung jawab penyediaan lahan, jaminan pasokan sampah 300 TPD dalam PKS Pemda, dan mekanisme kompensasi apabila pasokan di bawah minimum perlu diselaraskan dengan Biro Hukum Pemda.',
      consistencyRef: 'Term Sheet Pasal E · PKS Pemda',
      paragraphs: [
        '3.1. Investor berhak atas pengendalian mayoritas strategis sesuai porsi 62% dan penerimaan dividen proporsional, serta berkewajiban menyediakan pendanaan modal proyek sesuai jadwal tranche yang disepakati hingga Commercial Operation Date (COD).',
        '3.2. Developer (PT. Foresyndo Global Indonesia) berhak atas hak pengelolaan pengembangan teknis-komersial dan dividen 30%, serta berkewajiban memimpin koordinasi teknologi WTE (OGB, Anaerobic Digestion, CBG, RDF), pengawasan EPC, dan persiapan operasi komersial.',
        '3.3. BUMD berhak atas akses informasi tata kelola, hak pengawasan kepatuhan layanan daerah, dan dividen 8%, serta berkewajiban memfasilitasi koordinasi kelembagaan Pemerintah Daerah, kelancaran PKS Pemda, dan sinkronisasi perizinan daerah.',
      ],
    },
    {
      articleNumber: 4,
      title: 'Kontribusi Modal dan Kewajiban Pendanaan',
      reviewFlag: 'Perlu Negosiasi',
      legalReviewNote:
        '[PERLU NEGOSIASI] Nilai final CAPEX indikatif (Rp534,78 Miliar termasuk modal kerja 12 bulan), jadwal pencairan 4 tranche, serta mekanisme pembiayaan tambahan (debt vs shareholder loan) harus difinalisasi sebelum Financial Close.',
      consistencyRef: 'Term Sheet Pasal B · Model Finansial Portal',
      paragraphs: [
        '4.1. Investor berkomitmen menyetorkan dana modal untuk pengadaan mesin dan peralatan WTE, pekerjaan konstruksi sipil dan infrastruktur, armada operasional (40 unit compactor truck), biaya engineering/perizinan, serta modal kerja proyek 12 bulan sesuai total nilai indikatif pada Term Sheet dan hasil due diligence final.',
        '4.2. Penyetoran modal dilakukan secara bertahap (4 Tranche) berdasarkan pemenuhan Conditions Precedent: (i) Pendirian SPV & PKS Pemda (30%); (ii) Konstruksi Sipil & Pengapalan Mesin (40%); (iii) Armada & Instalasi Mekanikal-Elektrikal (20%); dan (iv) Commissioning & Modal Kerja Pra-COD (10%).',
        '4.3. Kebutuhan pembiayaan utang pihak ketiga atau jaminan korporasi hanya dapat dilakukan oleh SPV berdasarkan persetujuan tertulis Reserved Matters.',
      ],
    },
    {
      articleNumber: 5,
      title: 'Tata Kelola SPV',
      reviewFlag: 'Perlu Pemeriksaan Hukum',
      legalReviewNote:
        '[PERLU PEMERIKSAAN HUKUM] Kesesuaian struktur tata kelola SPV dengan UU No. 40 Tahun 2007 tentang Perseroan Terbatas, peraturan BUMD/keuangan daerah, dan Anggaran Dasar SPV.',
      consistencyRef: 'Anggaran Dasar SPV · UU PT No. 40/2007',
      paragraphs: [
        '5.1. SPV dikelola berdasarkan prinsip Good Corporate Governance (GCG), transparansi, akuntabilitas, dan kepatuhan penuh terhadap Undang-Undang Perseroan Terbatas serta regulasi lingkungan hidup dan energi terbarukan.',
        '5.2. Anggaran Dasar SPV wajib merefleksikan seluruh ketentuan tata kelola dalam SHA ini. Apabila terdapat perbedaan penafsiran antara Anggaran Dasar dan SHA, sepanjang diperbolehkan hukum Indonesia, Para Pihak wajib segera menyesuaikan Anggaran Dasar agar selaras dengan SHA.',
      ],
    },
    {
      articleNumber: 6,
      title: 'Pengangkatan Direksi dan Komisaris',
      reviewFlag: 'Perlu Negosiasi',
      legalReviewNote:
        '[PERLU NEGOSIASI] Jumlah tepat anggota Direksi dan Dewan Komisaris, penunjukan Direktur Utama vs Direktur Keuangan/Operasional, serta hak nominasi kursi Komisaris bagi BUMD (8%) perlu ditetapkan secara final.',
      consistencyRef: 'Term Sheet Pasal E · Anggaran Dasar SPV',
      paragraphs: [
        '6.1. Susunan Direksi SPV dinominasikan secara berimbang berdasarkan kompetensi proyek: Investor berhak menominasikan Direktur Keuangan dan representasi manajemen mayoritas, sedangkan Developer menominasikan Direktur Operasional/Teknis dan komersial proyek sesuai pembagian peran eksekutif.',
        '6.2. Dewan Komisaris terdiri atas perwakilan Investor (Komisaris Utama dan anggota), perwakilan Developer (1 Komisaris), serta perwakilan BUMD (1 Komisaris) guna menjamin pengawasan kepentingan daerah, investor, dan developer secara proporsional.',
        '6.3. Pengangkatan, pemberhentian, dan remunerasi Direksi dan Dewan Komisaris ditetapkan melalui keputusan RUPS sesuai Anggaran Dasar SPV.',
      ],
    },
    {
      articleNumber: 7,
      title: 'Hak Suara dan Reserved Matters',
      reviewFlag: 'Perlu Negosiasi & Pemeriksaan Hukum',
      legalReviewNote:
        '[PERLU NEGOSIASI & PEMERIKSAAN HUKUM] Daftar lengkap Reserved Matters serta ambang batas kuorum (misalnya persetujuan bulat 100% vs supermajority ≥75% dengan hak veto protektif BUMD dan Developer) perlu dirumuskan secara tegas oleh konsultan hukum.',
      consistencyRef: 'Term Sheet Pasal E · Anggaran Dasar SPV',
      paragraphs: [
        '7.1. Keputusan operasional biasa dalam RUPS diambil berdasarkan suara terbanyak sederhana (>50%) sesuai kepemilikan saham (satu saham satu suara), kecuali untuk hal-hal strategis yang ditetapkan sebagai Reserved Matters.',
        '7.2. Tindakan berikut merupakan Reserved Matters yang wajib memperoleh persetujuan tertulis dari Investor, Developer, dan BUMD (atau kuorum khusus sesuai kesepakatan akhir): (a) perubahan Anggaran Dasar & struktur modal SPV; (b) penerbitan saham baru; (c) penjualan atau penjaminan aset utama pabrik WTE; (d) pengubahan ketentuan PKS Pemda atau tarif tipping fee; (e) pengajuan pinjaman di atas ambang batas tertentu; dan (f) pembubaran atau penggabungan SPV.',
      ],
    },
    {
      articleNumber: 8,
      title: 'Kebijakan Dividen 60% dan Laba Ditahan 40%',
      reviewFlag: 'Selaras Term Sheet',
      legalReviewNote:
        'Formulasi pembagian dividen 60% dan laba ditahan 40% telah selaras dengan Term Sheet dan modul Shareholders & Dividend Distribution, tunduk pada verifikasi cadangan wajib Pasal 70 UU PT.',
      consistencyRef: 'Term Sheet Pasal C · Modul Shareholders & Dividend · UU PT Pasal 70-71',
      paragraphs: [
        '8.1. Dari setiap Laba Bersih yang Tersedia untuk Dibagikan (Distributable Net Profit) setiap tahun buku setelah memenuhi cadangan wajib undang-undang perseroan, kewajiban perpajakan, dan kewajiban kontraktual perusahaan, SPV mengalokasikan 60% (enam puluh persen) sebagai Dividen Pemegang Saham dan 40% (empat puluh persen) sebagai Laba Ditahan (Retained Earnings).',
        '8.2. Alokasi Dividen (60% laba bersih) dibagikan secara proporsional kepada para pemegang saham: Investor menerima 62% dari total dividen, Developer menerima 30% dari total dividen, dan BUMD menerima 8% dari total dividen.',
        '8.3. Dana ditahan (40%) dicatat sebagai ekuitas ditahan SPV untuk penguatan permodalan, pemeliharaan modal (major overhaul), dan cadangan risiko operasional, dan tidak diperlakukan sebagai pendapatan atau dividen pemegang saham. Seluruh distribusi dividen wajib disahkan melalui RUPS Tahunan.',
      ],
    },
    {
      articleNumber: 9,
      title: 'Larangan Pengenceran Saham Tanpa Persetujuan',
      reviewFlag: 'Perlu Pemeriksaan Hukum',
      legalReviewNote:
        '[PERLU PEMERIKSAAN HUKUM] Klausul anti-dilusi dan perlindungan saham permanen BUMD (8%) serta Developer (30%) terhadap hak memesan efek terlebih dahulu (HMETD/pre-emptive rights) harus disesuaikan dengan Pasal 43 UU PT.',
      consistencyRef: 'Term Sheet Pasal A & E · Anggaran Dasar SPV',
      paragraphs: [
        '9.1. Tidak ada Pemegang Saham yang dapat terdilusi persentase kepemilikan saham permanennya (62% Investor, 30% Developer, 8% BUMD) melalui penerbitan saham baru, konversi utang menjadi saham, atau restrukturisasi modal tanpa persetujuan tertulis terlebih dahulu dari seluruh Pemegang Saham.',
        '9.2. Dalam hal RUPS menyetujui peningkatan modal dasar dan disetor di masa mendatang, setiap Pemegang Saham memiliki hak memesan efek terlebih dahulu (pre-emptive right) secara proporsional untuk mempertahankan rasio 62% : 30% : 8%, atau mekanisme perlindungan anti-dilusi lain yang disepakati bersama.',
      ],
    },
    {
      articleNumber: 10,
      title: 'Pengalihan Saham dan Mekanisme Exit',
      reviewFlag: 'Perlu Negosiasi & Pemeriksaan Hukum',
      legalReviewNote:
        '[PERLU NEGOSIASI & PEMERIKSAAN HUKUM] Periode lock-up saham (misalnya 3–5 tahun pasca COD), formula valuasi harga wajar (DCF/Fair Market Value), serta pembatasan pengalihan kepada pihak ketiga tanpa persetujuan Pemda dalam PKS harus dinegosiasikan.',
      consistencyRef: 'Term Sheet Pasal E · PKS Pemda · Anggaran Dasar SPV',
      paragraphs: [
        '10.1. Para Pemegang Saham sepakat memberlakukan masa larangan pengalihan saham (lock-up period) sejak pendirian SPV hingga proyek mencapai operasi komersial stabil (COD + periode yang disepakati dalam perjanjian final), kecuali pengalihan kepada afiliasi terkendali dengan tetap mempertahankan kewajiban penuh dalam SHA.',
        '10.2. Setiap rencana pengalihan saham setelah masa lock-up wajib terlebih dahulu ditawarkan secara tertulis kepada Pemegang Saham lainnya sesuai Hak Penolakan Pertama (Right of First Refusal / ROFR) secara proporsional, serta memperhatikan persetujuan Pemerintah Daerah apabila dipersyaratkan dalam PKS Pemda.',
        '10.3. Ketentuan Tag-Along Right (hak ikut menjual bagi pemegang saham minoritas BUMD 8% dan Developer 30%) dan syarat khusus Drag-Along Right serta mekanisme exit strategis akan diatur rinci setelah evaluasi hukum bersama.',
      ],
    },
    {
      articleNumber: 11,
      title: 'Wanprestasi dan Kegagalan Memenuhi Komitmen Modal',
      reviewFlag: 'Perlu Negosiasi & Pemeriksaan Hukum',
      legalReviewNote:
        '[PERLU NEGOSIASI & PEMERIKSAAN HUKUM] Masa tenggang perbaikan (cure period, mis. 30–60 hari), denda keterlambatan penyetoran modal tranche, serta opsi penggantian investor atau penyesuaian hak suara saat default memerlukan tinjauan hukum mendalam.',
      consistencyRef: 'Term Sheet Pasal B & E · Anggaran Dasar SPV',
      paragraphs: [
        '11.1. Peristiwa Wanprestasi (Event of Default) terjadi apabila salah satu Pemegang Saham gagal menyetorkan kewajiban modal sesuai jadwal tranche, melanggar Reserved Matters atau kewajiban utama PKS Pemda, atau dinyatakan pailit/dilikuidasi.',
        '11.2. Pihak yang melakukan wanprestasi diberikan pemberitahuan tertulis dan masa tenggang perbaikan (cure period) sebelum pihak tidak wanprestasi berhak menempuh pemulihan kontraktual, penangguhan hak suara atau hak dividen tertunda, maupun opsi pembelian saham pihak wanprestasi sesuai mekanisme valuasi independen.',
      ],
    },
    {
      articleNumber: 12,
      title: 'Audit dan Transparansi Keuangan',
      reviewFlag: 'Selaras Term Sheet',
      legalReviewNote:
        'Kewajiban audit KAP independen, pelaporan kuartalan, dan pemisahan pembukuan jasa angkut Pemda (Rp230.000/ton) serta tipping fee (Rp600.000/ton) selaras dengan Term Sheet dan standar akuntabilitas BUMD.',
      consistencyRef: 'Term Sheet Pasal D & E · PKS Pemda',
      paragraphs: [
        '12.1. Laporan keuangan tahunan SPV wajib diaudit oleh Kantor Akuntan Publik (KAP) independen yang terdaftar di OJK/Kemenkeu dan disetujui oleh RUPS.',
        '12.2. Direksi wajib menyampaikan laporan operasional, neraca massa pengolahan (300 TPD), laporan arus kas, serta pemisahan pencatatan pendapatan Jasa Pelayanan Pemda (Rp230.000/ton) dan Tipping Fee (Rp600.000/ton) secara bulanan/kuartalan kepada seluruh Pemegang Saham.',
        '12.3. BUMD, Investor, dan Developer berhak melakukan pemeriksaan dokumen pembukuan atau audit khusus dengan pemberitahuan wajar guna memastikan transparansi penuh.',
      ],
    },
    {
      articleNumber: 13,
      title: 'Kerahasiaan',
      reviewFlag: 'Selaras Term Sheet',
      legalReviewNote:
        'Mengikat sejak NDA ditandatangani (Tahap 1) dan dilanjutkan secara penuh dalam SHA, dengan pengecualian keterbukaan informasi wajib kepada regulator/DPRD sesuai peraturan perundang-undangan.',
      consistencyRef: 'NDA (Tahap 1) · Term Sheet Pasal E',
      paragraphs: [
        '13.1. Para Pihak wajib menjaga kerahasiaan seluruh informasi teknis mesin OGB, desain reaktor Anaerobic Digestion, model keuangan, ketentuan komersial offtake CBG/RDF, dan isi SHA ini selama berlakunya perjanjian serta tetap berlaku untuk jangka waktu 3 (tiga) tahun setelah pengakhiran.',
        '13.2. Pengungkapan hanya diperbolehkan kepada penasihat hukum/keuangan di bawah kewajiban kerahasiaan, lembaga pembiayaan proyek, atau instansi pemerintah/legislatif apabila diwajibkan oleh ketentuan peraturan perundang-undangan.',
      ],
    },
    {
      articleNumber: 14,
      title: 'Deadlock dan Penyelesaian Sengketa',
      reviewFlag: 'Perlu Negosiasi & Pemeriksaan Hukum',
      legalReviewNote:
        '[PERLU NEGOSIASI & PEMERIKSAAN HUKUM] Mekanisme eskalasi kebuntuan (cooling-off & mediasi pimpinan puncak) dan pemilihan forum arbitrase BANI vs Pengadilan Negeri perlu disepakati secara final oleh ketiga pihak termasuk BUMD.',
      consistencyRef: 'Term Sheet Pasal E · PKS Pemda',
      paragraphs: [
        '14.1. Apabila terjadi kebuntuan pengambilan keputusan (Deadlock) atas Reserved Matters dalam dua kali RUPS berturut-turut, permasalahan wajib dieskalasikan kepada pimpinan puncak masing-masing Pemegang Saham selama 30 (tiga puluh) hari kalender untuk mencapai penyelesaian musyawarah.',
        '14.2. Selama proses penyelesaian deadlock atau sengketa berlangsung, seluruh Para Pihak wajib menjamin kesinambungan operasional fasilitas WTE 300 TPD dan pemenuhan layanan publik dalam PKS Pemda agar tidak terhenti.',
        '14.3. Setiap sengketa yang tidak dapat diselesaikan melalui musyawarah dalam 30 hari kalender diselesaikan secara final dan mengikat melalui Badan Arbitrase Nasional Indonesia (BANI) di Jakarta menurut hukum Republik Indonesia.',
      ],
    },
    {
      articleNumber: 15,
      title: 'Jangka Waktu dan Pengakhiran Perjanjian',
      reviewFlag: 'Perlu Negosiasi & Pemeriksaan Hukum',
      legalReviewNote:
        '[PERLU NEGOSIASI & PEMERIKSAAN HUKUM] Penyelarasan jangka waktu SHA (min. 20 tahun masa proyek + masa perpanjangan) dengan masa konsesi PKS Pemerintah Daerah dan ketentuan likuidasi atau serah terima aset (BOT/BOO) di akhir masa kerja sama.',
      consistencyRef: 'PKS Pemda · Model Finansial 20 Tahun · Anggaran Dasar SPV',
      paragraphs: [
        '15.1. SHA ini mulai berlaku sejak tanggal penandatanganan oleh seluruh Para Pihak dan tetap berlaku penuh sepanjang berjalannya SPV dan masa kerja sama proyek (proyeksi dasar 20 tahun operasi serta perpanjangannya sesuai PKS Pemda), kecuali diakhiri lebih awal berdasarkan kesepakatan tertulis seluruh Pemegang Saham atau apabila salah satu pihak tidak lagi memiliki saham secara sah.',
        '15.2. Ketentuan mengenai Kerahasiaan (Pasal 13), Penyelesaian Sengketa (Pasal 14), serta kewajiban keuangan yang belum diselesaikan tetap berlaku meskipun SHA ini berakhir.',
        '15.3. Dokumen rancangan ini masih bersifat kesepakatan konseptual awal dan penandatanganan final tunduk pada pemeriksaan hukum lengkap, finalisasi Anggaran Dasar SPV, dan penandatanganan PKS Pemda.',
      ],
    },
  ],
  updatedAt: '2026-12-14T00:00:00.000Z',
};

export const DEFAULT_LEGAL_DOCUMENTS: LegalDocumentCategory[] = [
  {
    id: 'legal_akta_pendirian',
    orderNumber: 1,
    categoryTitle: 'Akta Pendirian Perusahaan',
    description: 'Salinan autentik Akta Notaris pendirian PT. Foresyndo Global Indonesia.',
    status: 'Terverifikasi',
    confidentiality: 'Sangat Rahasia (Watermarked)',
    allowedViewRoles: ['Admin', 'BUMD', 'Investor', 'Developer'],
    allowedDownloadRoles: ['Admin', 'Investor', 'Developer'],
    documentNumber: 'Akta No. 15',
    issuingAuthority: 'Notaris Lia Kumala Dewi, S.H., M.Kn. (Kabupaten Bandung)',
    issueDate: '2022-10-26',
    expiryDate: '',
    legalReviewNote:
      'Salinan Akta Pendirian PT. Foresyndo Global Indonesia Nomor 15 tanggal 26 Oktober 2022 dibuat di hadapan Notaris Lia Kumala Dewi, S.H., M.Kn., Kabupaten Bandung (Modal Dasar Rp5.000.000.000; Modal Ditempatkan/Disetor Rp3.000.000.000).',
    fileName: 'AKTA_PENDIRIAN_PT_FORESYNDO_GLOBAL_INDONESIA_No15_2022.pdf',
    storedFileName: 'legal_akta_pendirian-akta15-2022.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 1668492,
    uploadedAt: '2026-12-15T11:36:00.000Z',
    uploadedByRole: 'Admin (Pemilik Dokumen)',
    verifiedBy: 'Dokumen Autentik Terunggah (Salinan Akta Notaris)',
    verifiedAt: '2026-12-15T11:36:00.000Z',
  },
  {
    id: 'legal_sk_pengesahan',
    orderNumber: 2,
    categoryTitle: 'SK Pengesahan Badan Hukum',
    description: 'Keputusan Menteri Hukum dan Hak Asasi Manusia RI atas pengesahan pendirian badan hukum PT Foresyndo Global Indonesia.',
    status: 'Terverifikasi',
    confidentiality: 'Sangat Rahasia (Watermarked)',
    allowedViewRoles: ['Admin', 'BUMD', 'Investor', 'Developer'],
    allowedDownloadRoles: ['Admin', 'Investor', 'Developer'],
    documentNumber: 'AHU-0074381.AH.01.01.TAHUN 2022',
    issuingAuthority: 'Menteri Hukum dan Hak Asasi Manusia RI (Ditjen AHU)',
    issueDate: '2022-10-26',
    expiryDate: '',
    legalReviewNote:
      'SK Pengesahan Pendirian Badan Hukum PT Foresyndo Global Indonesia Nomor AHU-0074381.AH.01.01.TAHUN 2022 (Daftar Perseroan Nomor AHU-0214212.AH.01.11.TAHUN 2022) ditetapkan di Jakarta tanggal 26 Oktober 2022 berdasarkan Akta No. 15 Notaris Lia Kumala Dewi, S.H., M.Kn.',
    fileName: 'SK_PENGESAHAN_KEMENKUMHAM_AHU_0074381_2022_FGI.pdf',
    storedFileName: 'legal_sk_pengesahan-ahu-0074381-2022.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 61446,
    uploadedAt: '2026-12-15T12:06:00.000Z',
    uploadedByRole: 'Admin (Pemilik Dokumen)',
    verifiedBy: 'Dokumen Autentik Terunggah (Ditjen AHU Kemenkumham RI)',
    verifiedAt: '2026-12-15T12:06:00.000Z',
  },
  {
    id: 'legal_nib',
    orderNumber: 3,
    categoryTitle: 'NIB (Nomor Induk Berusaha)',
    description: 'Perizinan Berusaha Berbasis Risiko (Nomor Induk Berusaha) resmi sistem OSS-RBA PT. Foresyndo Global Indonesia.',
    status: 'Terverifikasi',
    confidentiality: 'Terbatas (Due Diligence)',
    allowedViewRoles: ['Admin', 'BUMD', 'Investor', 'Developer'],
    allowedDownloadRoles: ['Admin', 'BUMD', 'Investor', 'Developer'],
    documentNumber: '2610220060609',
    issuingAuthority: 'Menteri Investasi / Kepala BKPM (Sistem OSS-RBA)',
    issueDate: '2022-10-26',
    expiryDate: '',
    legalReviewNote:
      'NIB 2610220060609 diterbitkan di Jakarta tanggal 26 Oktober 2022 atas nama PT Foresyndo Global Indonesia (Status PMDN, Skala Usaha Kecil, alamat Jl. Raya Banjaran KM. 13 Kab. Bandung). Catatan uji tuntas: verifikasi penyesuaian KBLI proyek pengolahan limbah & energi pada lampiran OSS.',
    fileName: 'NIB_2610220060609_PT_FORESYNDO_GLOBAL_INDONESIA.pdf',
    storedFileName: 'legal_nib-2610220060609.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 84372,
    uploadedAt: '2026-12-15T11:42:00.000Z',
    uploadedByRole: 'Admin (Pemilik Dokumen)',
    verifiedBy: 'Dokumen Autentik Terunggah (Sistem OSS-RBA)',
    verifiedAt: '2026-12-15T11:42:00.000Z',
  },
  {
    id: 'legal_npwp',
    orderNumber: 4,
    categoryTitle: 'NPWP Perusahaan',
    description: 'Kartu Nomor Pokok Wajib Pajak (NPWP) resmi PT. Foresyndo Global Indonesia dari Direktorat Jenderal Pajak.',
    status: 'Terverifikasi',
    confidentiality: 'Sangat Rahasia (Watermarked)',
    allowedViewRoles: ['Admin', 'Investor', 'Developer'],
    allowedDownloadRoles: ['Admin', 'Developer'],
    documentNumber: '61.491.199.8-445.000',
    issuingAuthority: 'KPP Pratama Soreang – Direktorat Jenderal Pajak (DJP)',
    issueDate: '2022-10-26',
    expiryDate: '',
    legalReviewNote:
      'NPWP 61.491.199.8-445.000 terdaftar atas nama PT. Foresyndo Global Indonesia, beralamat di Jalan Raya Banjaran KM. 13 RT. 000 RW. 000, Langonsari, Pameungpeuk, Kab. Bandung, Jawa Barat (KPP Pratama Soreang, tanggal daftar 26/10/2022).',
    fileName: 'NPWP_614911998445000_PT_FORESYNDO_GLOBAL_INDONESIA.jpg',
    storedFileName: 'legal_npwp-fgi.jpg',
    mimeType: 'image/jpeg',
    fileSizeBytes: 12560,
    uploadedAt: '2026-12-15T12:01:00.000Z',
    uploadedByRole: 'Admin (Pemilik Dokumen)',
    verifiedBy: 'Dokumen Autentik Terunggah (Kartu NPWP DJP)',
    verifiedAt: '2026-12-15T12:01:00.000Z',
  },
  {
    id: 'legal_perizinan_sertifikat',
    orderNumber: 5,
    categoryTitle: 'Perizinan Berusaha dan Sertifikat Standar',
    description: 'Lampiran NIB OSS-RBA dan Sertifikat Standar Perizinan Berusaha Berbasis Risiko PT. Foresyndo Global Indonesia.',
    status: 'Terverifikasi',
    confidentiality: 'Terbatas (Due Diligence)',
    allowedViewRoles: ['Admin', 'BUMD', 'Investor', 'Developer'],
    allowedDownloadRoles: ['Admin', 'BUMD', 'Investor', 'Developer'],
    documentNumber: 'Sertifikat Standar 26102200606090002 & 26102200606090003',
    issuingAuthority: 'DPMPTSP Kab. Bandung & DPMPTSP Prov. Jawa Barat (Sistem OSS-RBA)',
    issueDate: '2022-10-26',
    expiryDate: '',
    legalReviewNote:
      'Lampiran NIB 2610220060609 memuat KBLI 79911, 68200, 55110, 68111 (Sertifikat Standar 26102200606090002 terbit 26-10-2022), dan 56210 (Sertifikat Standar 26102200606090003 tercantum belum terverifikasi). Catatan uji tuntas: perlu penambahan KBLI pengolahan sampah/energi & izin lingkungan SPV proyek WTE.',
    fileName: 'PERIZINAN_BERUSAHA_DAN_SERTIFIKAT_STANDAR_2610220060609.pdf',
    storedFileName: 'legal_perizinan_sertifikat-2610220060609.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 584370,
    uploadedAt: '2026-12-15T11:48:00.000Z',
    uploadedByRole: 'Admin (Pemilik Dokumen)',
    verifiedBy: 'Dokumen Autentik Terunggah (Sistem OSS-RBA)',
    verifiedAt: '2026-12-15T11:48:00.000Z',
  },
  {
    id: 'legal_daftar_pemegang_saham',
    orderNumber: 6,
    categoryTitle: 'Daftar Pemegang Saham',
    description: 'Data Perseroan, rincian KBLI, modal dasar/disetor, serta susunan Pengurus dan Pemegang Saham PT. Foresyndo Global Indonesia.',
    status: 'Terverifikasi',
    confidentiality: 'Sangat Rahasia (Watermarked)',
    allowedViewRoles: ['Admin', 'Investor', 'Developer'],
    allowedDownloadRoles: ['Admin', 'Investor', 'Developer'],
    documentNumber: 'Lampiran Pengesahan Pendirian (Akta No. 15)',
    issuingAuthority: 'Ditjen AHU Kemenkumham RI / Notaris Lia Kumala Dewi, S.H., M.Kn.',
    issueDate: '2022-10-26',
    expiryDate: '',
    legalReviewNote:
      'Modal Dasar Rp5.000.000.000 (5.000 lembar @ Rp1.000.000); Modal Ditempatkan/Disetor Rp3.000.000.000 (3.000 lembar): Direktur Utama (1.800 lembar / Rp1.800.000.000), Agus Budiman Saputra – Direktur (600 lembar / Rp600.000.000), Fawaz Salim – Komisaris (600 lembar / Rp600.000.000). Juga memuat daftar 11 KBLI usaha tahun 2020.',
    fileName: 'DAFTAR_PEMEGANG_SAHAM_PT_FORESYNDO_GLOBAL_INDONESIA.pdf',
    storedFileName: 'legal_daftar_pemegang_saham-akta15-2022.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 288523,
    uploadedAt: '2026-12-15T11:54:00.000Z',
    uploadedByRole: 'Admin (Pemilik Dokumen)',
    verifiedBy: 'Dokumen Autentik Terunggah (Profil Perseroan & DPS)',
    verifiedAt: '2026-12-15T11:54:00.000Z',
  },
];




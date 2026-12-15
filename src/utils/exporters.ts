import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  TERM_SHEET_BINDING_MATRIX,
  TERM_SHEET_GOVERNANCE_RULES,
} from '../data/defaultProjectData';
import type {
  ComputedFinancials,
  DividendCalculationResult,
  DividendForecastRow,
  DividendHistoryEntry,
  LegalAuditLogEntry,
  LegalDocumentCategory,
  LegalRole,
  ProjectConfig,
  ShaData,
  TermSheetData,
} from '../types/project';
import { formatIDRExact, formatIDRMiliar, formatNumberID, formatPercent } from './financialEngine';

export function exportFinancialsExcel(
  config: ProjectConfig,
  financials: ComputedFinancials,
  filePrefix = 'Foresyndo_WTE_300_TPD'
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Ringkasan KPI
  const kpiRows = [
    ['FORESYNDO WTE 300 TPD – INVESTMENT PROJECT PORTAL'],
    ['Perusahaan Pengembang', config.company.companyName],
    ['Nama Proyek', config.company.projectName],
    ['Tanggal Ekspor', new Date().toLocaleDateString('id-ID')],
    [],
    ['INDIKATOR UTAMA', 'NILAI', 'KLASIFIKASI'],
    ['Kapasitas Pengolahan', `${formatNumberID(financials.annualWasteTon / config.operations.operatingDays, 0)} ton/hari`, 'Data dasar'],
    ['Hari Operasi Tahunan', `${formatNumberID(config.operations.operatingDays, 0)} hari/tahun`, 'Data dasar'],
    ['Kapasitas Tahunan', `${formatNumberID(financials.annualWasteTon, 0)} ton/tahun`, 'Data dasar'],
    ['Total Investasi (CAPEX + Modal Kerja)', financials.totalInvestment, 'Data dasar'],
    ['Total CAPEX (termasuk Contingency 10%)', financials.totalCapex, 'Data dasar'],
    ['Modal Kerja 12 Bulan', financials.workingCapital, 'Data dasar'],
    ['Pendapatan Tahunan (Normal)', financials.totalRevenue, 'Asumsi simulasi'],
    ['OPEX Tahunan (Normal)', financials.totalOpex, 'Data dasar'],
    ['Operating Cash Surplus Tahunan', financials.operatingCashSurplus, 'Asumsi simulasi'],
    ['Simple Cash ROI (%)', Number(financials.simpleCashRoiPercent.toFixed(2)), 'Asumsi simulasi'],
    ['Simple Payback Period (Tahun)', Number(financials.simplePaybackYears.toFixed(2)), 'Asumsi simulasi'],
    ['Internal Rate of Return - IRR (%)', Number(financials.irrPercent.toFixed(2)), 'Asumsi simulasi'],
    ['NPV (Discount Rate 10%)', financials.npv10Percent, 'Asumsi simulasi'],
    ['NPV (Discount Rate 12%)', financials.npv12Percent, 'Asumsi simulasi'],
    ['Operating BEP (ton/hari)', Number(financials.operatingBepTpd.toFixed(2)), 'Asumsi simulasi'],
  ];
  const wsKpi = XLSX.utils.aoa_to_sheet(kpiRows);
  wsKpi['!cols'] = [{ wch: 42 }, { wch: 28 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsKpi, 'Ringkasan KPI');

  // Sheet 2: CAPEX & OPEX
  const capexOpexRows = [
    ['STRUKTUR INVESTASI (CAPEX & MODAL KERJA)'],
    ['Komponen', 'Nilai (Rp)', 'Porsi (%)', 'Klasifikasi'],
    ...financials.capexItems.map((item) => [
      item.label,
      item.amount,
      Number(item.sharePercent.toFixed(2)),
      item.classification,
    ]),
    ['TOTAL KEBUTUHAN DANA', financials.totalInvestment, 100, 'Data dasar'],
    [],
    ['STRUKTUR BIAYA OPERASIONAL TAHUNAN (OPEX)'],
    ['Komponen Biaya', 'Kategori', 'Nilai (Rp)', 'Porsi (%)'],
    ...financials.opexItems.map((item) => [
      item.label,
      item.category,
      item.amount,
      Number(item.sharePercent.toFixed(2)),
    ]),
    ['TOTAL OPEX TAHUNAN', '', financials.totalOpex, 100],
  ];
  const wsCapex = XLSX.utils.aoa_to_sheet(capexOpexRows);
  wsCapex['!cols'] = [{ wch: 42 }, { wch: 26 }, { wch: 24 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsCapex, 'CAPEX & OPEX');

  // Sheet 3: Produksi & Pendapatan (Pemda & Tipping Fee Terpisah)
  const revRows = [
    ['ESTIMASI PRODUKSI & PENDAPATAN TAHUNAN'],
    ['Sumber Pendapatan', 'Kategori', 'Volume', 'Tarif / Harga Satuan (Rp)', 'Total Pendapatan (Rp)', 'Klasifikasi'],
    ...financials.revenueItems.map((item) => [
      item.label,
      item.category,
      item.volumeLabel,
      item.unitPrice,
      item.amount,
      item.classification,
    ]),
    ['TOTAL PENDAPATAN TAHUNAN', '', '', '', financials.totalRevenue, ''],
  ];
  const wsRev = XLSX.utils.aoa_to_sheet(revRows);
  wsRev['!cols'] = [{ wch: 38 }, { wch: 28 }, { wch: 18 }, { wch: 24 }, { wch: 24 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsRev, 'Pendapatan');

  // Sheet 4: Cashflow 20 Tahun
  const cfRows = [
    ['PROYEKSI ARUS KAS (CASHFLOW) TAHUN 0 - 20'],
    [
      'Tahun',
      'Keterangan',
      'Faktor Operasi (%)',
      'Faktor OPEX (%)',
      'Pendapatan (Rp)',
      'OPEX (Rp)',
      'Operating Cashflow (Rp)',
      'Investasi Awal (Rp)',
      'Pengembalian Modal Kerja (Rp)',
      'Net Cashflow (Rp)',
      'Cumulative Cashflow (Rp)',
    ],
    ...financials.cashflowRows.map((row) => [
      row.year,
      row.label,
      row.operatingFactor,
      row.opexFactor,
      row.revenue,
      row.opex,
      row.operatingCashflow,
      row.initialInvestment,
      row.workingCapitalReturn,
      row.netCashflow,
      row.cumulativeCashflow,
    ]),
  ];
  const wsCf = XLSX.utils.aoa_to_sheet(cfRows);
  wsCf['!cols'] = Array(11).fill({ wch: 22 });
  XLSX.utils.book_append_sheet(wb, wsCf, 'Cashflow 20 Tahun');

  XLSX.writeFile(wb, `${filePrefix}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportProposalPDF(
  config: ProjectConfig,
  financials: ComputedFinancials,
  mode: 'proposal' | 'investor' | 'cashflow' | 'simulator' = 'proposal'
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const navy: [number, number, number] = [11, 25, 44];
  const emerald: [number, number, number] = [5, 150, 105];

  const subtitleMap = {
    proposal: 'DOKUMEN PROPOSAL INVESTASI PROYEK',
    investor: 'EXECUTIVE INVESTOR PRESENTATION DECK',
    cashflow: 'LAMPIRAN PROYEKSI ARUS KAS 20 TAHUN',
    simulator: 'HASIL SIMULASI KELAYAKAN FINANSIAL',
  };

  // Header Banner
  doc.setFillColor(...navy);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setFillColor(...emerald);
  doc.rect(0, 36, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(config.company.companyName, 14, 12);
  doc.setFontSize(16);
  doc.text(config.company.projectName, 14, 21);
  doc.setFontSize(10);
  doc.setTextColor(167, 243, 208);
  doc.text(subtitleMap[mode], 14, 29);

  // Key Financial Summary Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text('1. Ringkasan Kelayakan Finansial Utama', 14, 48);

  autoTable(doc, {
    startY: 51,
    head: [['Parameter Finansial', 'Nilai Proyeksi', 'Klasifikasi']],
    body: [
      ['Total Kebutuhan Dana (CAPEX + Modal Kerja)', formatIDRMiliar(financials.totalInvestment), 'Data dasar'],
      ['Total CAPEX (termasuk Contingency 10%)', formatIDRMiliar(financials.totalCapex), 'Data dasar'],
      ['Pendapatan Tahunan (Tahun Normal)', formatIDRMiliar(financials.totalRevenue), 'Asumsi simulasi'],
      ['Biaya Operasional Tahunan (OPEX)', formatIDRMiliar(financials.totalOpex), 'Data dasar'],
      ['Operating Cash Surplus Tahunan', formatIDRMiliar(financials.operatingCashSurplus), 'Asumsi simulasi'],
      ['Simple Cash ROI', formatPercent(financials.simpleCashRoiPercent), 'Asumsi simulasi'],
      ['Simple Payback Period', `${formatNumberID(financials.simplePaybackYears, 2)} Tahun`, 'Asumsi simulasi'],
      ['Internal Rate of Return (IRR 20 Tahun)', formatPercent(financials.irrPercent), 'Asumsi simulasi'],
      ['Net Present Value (NPV @ 10%)', formatIDRMiliar(financials.npv10Percent), 'Asumsi simulasi'],
      ['Net Present Value (NPV @ 12%)', formatIDRMiliar(financials.npv12Percent), 'Asumsi simulasi'],
      ['Operating Break-Even Point (BEP)', `${formatNumberID(financials.operatingBepTpd, 2)} ton/hari`, 'Asumsi simulasi'],
    ],
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2 },
    columnStyles: { 1: { halign: 'right' } },
  });

  // Revenue Streams (Separated Pemda vs Tipping Fee)
  const afterKpiY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.text('2. Struktur Pendapatan Tahunan (Tarif Pemda & Tipping Fee Terpisah)', 14, afterKpiY);

  autoTable(doc, {
    startY: afterKpiY + 3,
    head: [['Sumber Pendapatan', 'Volume', 'Tarif/Harga', 'Nilai Tahunan (Rp)', 'Status']],
    body: [
      ...financials.revenueItems.map((r) => [
        r.label,
        r.volumeLabel,
        formatIDRExact(r.unitPrice),
        formatIDRExact(r.amount),
        r.classification,
      ]),
      ['TOTAL PENDAPATAN TAHUNAN', '', '', formatIDRExact(financials.totalRevenue), ''],
    ],
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
  });

  // Page 2: CAPEX, OPEX, and 20-Year Cashflow
  doc.addPage();
  doc.setFontSize(11);
  doc.text('3. Struktur CAPEX & OPEX Tahunan', 14, 16);

  autoTable(doc, {
    startY: 19,
    head: [['Komponen CAPEX & Modal Kerja', 'Nilai (Rp)', 'Porsi']],
    body: [
      ...financials.capexItems.map((c) => [c.label, formatIDRExact(c.amount), formatPercent(c.sharePercent)]),
      ['TOTAL KEBUTUHAN DANA', formatIDRExact(financials.totalInvestment), '100,00%'],
    ],
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  const afterCapexY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.text('4. Jadwal Arus Kas (Cashflow) 20 Tahun', 14, afterCapexY);

  autoTable(doc, {
    startY: afterCapexY + 3,
    head: [['Thn', 'Faktor', 'Pendapatan (Rp)', 'OPEX (Rp)', 'Net Cashflow (Rp)', 'Kumulatif (Rp)']],
    body: financials.cashflowRows.map((row) => [
      String(row.year),
      row.year === 0 ? 'Investasi' : `${row.operatingFactor}%`,
      formatIDRExact(row.revenue),
      formatIDRExact(row.opex),
      formatIDRExact(row.netCashflow),
      formatIDRExact(row.cumulativeCashflow),
    ]),
    theme: 'striped',
    headStyles: { fillColor: emerald, textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7 },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
  });

  // Governance Disclaimer Footer on last page
  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  if (finalY < 275) {
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Catatan Tata Kelola: Seluruh proyeksi finansial dan produksi berasal dari model neraca massa & asumsi dasar proyek. Perizinan, kontrak Pemda, jaminan pasokan sampah, dan offtake produk memerlukan validasi serta penyelesaian dokumen kontraktual resmi.',
      14,
      finalY,
      { maxWidth: 182 }
    );
  }

  doc.save(`Foresyndo_WTE_300_TPD_${mode}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportDividendExcel(
  config: ProjectConfig,
  simulation: DividendCalculationResult,
  forecastRows: DividendForecastRow[],
  historyRows: DividendHistoryEntry[]
): void {
  const wb = XLSX.utils.book_new();
  const total20YearRetained =
    forecastRows.length > 0 ? forecastRows[forecastRows.length - 1].cumulativeRetainedEarnings : 0;

  // Sheet 1: Struktur Pemegang Saham & Alokasi Dividen
  const summaryRows = [
    ['LAPORAN PEMBAGIAN DIVIDEN TAHUNAN & RETAINED EARNINGS SPV'],
    ['Perusahaan Pengembang', config.company.companyName],
    ['Nama Proyek', config.company.projectName],
    ['Laba Bersih Tersedia untuk Dibagikan (Distributable Net Profit)', simulation.distributableNetProfit],
    ['Alokasi Dividen Pemegang Saham (60%)', simulation.totalDividend],
    ['Alokasi Dana Ditahan Perusahaan / Retained Earnings (40%)', simulation.retainedEarnings],
    ['Catatan Penting', 'Dana ditahan (40%) bukan merupakan pendapatan atau dividen pemegang saham.'],
    [],
    [
      'Nama Pemegang Saham',
      'Persentase Saham (%)',
      'Total Dividen SPV (60%)',
      'Nilai Dividen Masing-Masing (Rp)',
      'Dana Ditahan SPV Tahun Berjalan (Rp)',
      'Akumulasi Laba Ditahan 20 Tahun (Rp)',
    ],
    ...simulation.allocations.map((a) => [
      a.name,
      a.sharePercent,
      simulation.totalDividend,
      a.dividendAmount,
      'Dikelola SPV (Bukan Dividen)',
      'Dikelola SPV (Bukan Dividen)',
    ]),
    [
      'TOTAL PEMBAGIAN DIVIDEN (100% DARI ALOKASI DIVIDEN)',
      simulation.totalAllocatedPercent,
      simulation.totalDividend,
      simulation.totalAllocatedDividend,
      simulation.retainedEarnings,
      total20YearRetained,
    ],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 42 }, { wch: 20 }, { wch: 24 }, { wch: 28 }, { wch: 30 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Alokasi Pemegang Saham');

  // Sheet 2: Dividend Forecast 20 Tahun
  const forecastSheetRows = [
    ['PROYEKSI DIVIDEN & AKUMULASI RETAINED EARNINGS (20 TAHUN)'],
    [
      'Tahun',
      'Keterangan',
      'Operating Cashflow (Rp)',
      'Laba Bersih Dibagikan (Rp)',
      'Total Dividen 60% (Rp)',
      'BUMD 8% (Rp)',
      'Investor 62% (Rp)',
      'Developer 30% (Rp)',
      'Dana Ditahan 40% (Rp)',
      'Akumulasi Laba Ditahan (Rp)',
    ],
    ...forecastRows.map((row) => [
      row.year,
      row.label,
      row.operatingCashflow,
      row.distributableNetProfit,
      row.totalDividend,
      row.bumdDividend,
      row.investorDividend,
      row.developerDividend,
      row.retainedEarnings,
      row.cumulativeRetainedEarnings,
    ]),
  ];
  const wsForecast = XLSX.utils.aoa_to_sheet(forecastSheetRows);
  wsForecast['!cols'] = Array(10).fill({ wch: 24 });
  XLSX.utils.book_append_sheet(wb, wsForecast, 'Dividend Forecast 20 Tahun');

  // Sheet 3: Dividend History (RUPS)
  const historySheetRows = [
    ['RIWAYAT PEMBAGIAN DIVIDEN BERDASARKAN KEPUTUSAN RUPS'],
    [
      'ID',
      'Tahun Buku',
      'Tanggal RUPS',
      'Nomor Risalah RUPS',
      'Status',
      'Laba Bersih Dibagikan (Rp)',
      'Total Dividen 60% (Rp)',
      'BUMD 8% (Rp)',
      'Investor 62% (Rp)',
      'Developer 30% (Rp)',
      'Dana Ditahan 40% (Rp)',
      'Catatan',
    ],
    ...(historyRows.length > 0
      ? historyRows.map((h) => [
          h.id,
          h.fiscalYear,
          h.rupsDate,
          h.rupsResolutionNumber,
          h.approvalStatus,
          h.distributableNetProfit,
          h.totalDividend,
          h.bumdDividend,
          h.investorDividend,
          h.developerDividend,
          h.retainedEarnings,
          h.notes,
        ])
      : [['Belum ada catatan RUPS tersimpan', '', '', '', '', '', '', '', '', '', '', '']]),
  ];
  const wsHistory = XLSX.utils.aoa_to_sheet(historySheetRows);
  wsHistory['!cols'] = Array(12).fill({ wch: 22 });
  XLSX.utils.book_append_sheet(wb, wsHistory, 'Dividend History RUPS');

  XLSX.writeFile(wb, `Foresyndo_WTE_Dividend_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportDividendPDF(
  config: ProjectConfig,
  simulation: DividendCalculationResult,
  forecastRows: DividendForecastRow[],
  historyRows: DividendHistoryEntry[]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const navy: [number, number, number] = [11, 25, 44];
  const emerald: [number, number, number] = [5, 150, 105];
  const total20YearRetained =
    forecastRows.length > 0 ? forecastRows[forecastRows.length - 1].cumulativeRetainedEarnings : 0;

  // Header
  doc.setFillColor(...navy);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setFillColor(...emerald);
  doc.rect(0, 36, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(config.company.companyName, 14, 12);
  doc.setFontSize(15);
  doc.text('SHAREHOLDERS & DIVIDEND DISTRIBUTION REPORT', 14, 21);
  doc.setFontSize(9.5);
  doc.setTextColor(167, 243, 208);
  doc.text('Struktur Kepemilikan Permanen SPV (BUMD 8% · Investor 62% · Developer 30%)', 14, 29);

  // Section 1: Summary & Policy
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text('1. Ringkasan Kebijakan Dividen & Simulasi Tahunan', 14, 47);

  autoTable(doc, {
    startY: 50,
    head: [['Parameter Distribusi Laba SPV', 'Nilai', 'Keterangan Kebijakan']],
    body: [
      [
        'Laba Bersih Tersedia untuk Dibagikan',
        formatIDRExact(simulation.distributableNetProfit),
        'Basis perhitungan RUPS / Simulasi',
      ],
      [
        'Total Dividen Pemegang Saham (60%)',
        formatIDRExact(simulation.totalDividend),
        '100% dibagikan ke BUMD, Investor, Developer',
      ],
      [
        'Dana Ditahan / Retained Earnings (40%)',
        formatIDRExact(simulation.retainedEarnings),
        'Ekuitas & cadangan internal SPV (Bukan dividen)',
      ],
      [
        'Akumulasi Laba Ditahan (Proyeksi 20 Tahun)',
        formatIDRMiliar(total20YearRetained),
        'Estimasi akumulasi cadangan 20 tahun',
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 1: { halign: 'right' } },
  });

  // Section 2: Shareholder Table
  const afterSummaryY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.text('2. Tabel Alokasi Dividen Pemegang Saham SPV', 14, afterSummaryY);

  autoTable(doc, {
    startY: afterSummaryY + 3,
    head: [['Nama Pemegang Saham', 'Saham', 'Total Dividen SPV', 'Nilai Dividen Masing-Masing', 'Dana Ditahan']],
    body: [
      ...simulation.allocations.map((a) => [
        a.name,
        `${a.sharePercent}%`,
        formatIDRExact(simulation.totalDividend),
        formatIDRExact(a.dividendAmount),
        'Cadangan SPV (40%)',
      ]),
      [
        'TOTAL ALOKASI DIVIDEN (100%)',
        `${simulation.totalAllocatedPercent}%`,
        formatIDRExact(simulation.totalDividend),
        formatIDRExact(simulation.totalAllocatedDividend),
        formatIDRExact(simulation.retainedEarnings),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: emerald, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
  });

  // Page 2: 20-Year Forecast + RUPS History + Governance Clause
  doc.addPage();
  doc.setFontSize(11);
  doc.text('3. Proyeksi Dividen & Akumulasi Laba Ditahan 20 Tahun', 14, 16);

  autoTable(doc, {
    startY: 19,
    head: [['Thn', 'Laba Bersih', 'Dividen (60%)', 'BUMD (8%)', 'Investor (62%)', 'Developer (30%)', 'Ditahan (40%)', 'Akumulasi Ditahan']],
    body: forecastRows.map((r) => [
      String(r.year),
      formatIDRMiliar(r.distributableNetProfit),
      formatIDRMiliar(r.totalDividend),
      formatIDRMiliar(r.bumdDividend),
      formatIDRMiliar(r.investorDividend),
      formatIDRMiliar(r.developerDividend),
      formatIDRMiliar(r.retainedEarnings),
      formatIDRMiliar(r.cumulativeRetainedEarnings),
    ]),
    theme: 'striped',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 7 },
    bodyStyles: { fontSize: 6.8 },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
  });

  const afterForecastY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  if (historyRows.length > 0 && afterForecastY < 240) {
    doc.setFontSize(10.5);
    doc.text('4. Riwayat Keputusan RUPS Dividen Tercatat', 14, afterForecastY);
    autoTable(doc, {
      startY: afterForecastY + 3,
      head: [['Thn Buku', 'No. Risalah RUPS', 'Status', 'Total Dividen (60%)', 'Dana Ditahan (40%)']],
      body: historyRows.map((h) => [
        String(h.fiscalYear),
        h.rupsResolutionNumber,
        h.approvalStatus,
        formatIDRExact(h.totalDividend),
        formatIDRExact(h.retainedEarnings),
      ]),
      theme: 'grid',
      headStyles: { fillColor: emerald, textColor: 255, fontSize: 7.5 },
      bodyStyles: { fontSize: 7.2 },
    });
  }

  const finalY = Math.min(272, (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8);
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Ketentuan Tata Kelola Wajib: Semua keputusan pembagian dividen harus mengikuti RUPS, anggaran dasar, peraturan perseroan, dan ketentuan pencadangan laba yang berlaku. Dana ditahan (40%) merupakan cadangan/ekuitas perusahaan SPV dan tidak boleh dianggap sebagai pendapatan atau dividen pemegang saham.',
    14,
    finalY,
    { maxWidth: 182 }
  );

  doc.save(`Foresyndo_WTE_Dividend_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportTermSheetPDF(config: ProjectConfig, termSheet: TermSheetData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const navy: [number, number, number] = [11, 25, 44];
  const emerald: [number, number, number] = [5, 150, 105];
  const totalCapital = termSheet.capitalItems.reduce((sum, item) => sum + item.amount, 0);

  // Header Banner
  doc.setFillColor(...navy);
  doc.rect(0, 0, 210, 38, 'F');
  doc.setFillColor(...emerald);
  doc.rect(0, 38, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(`${config.company.companyName} · ${termSheet.documentNumber}`, 14, 11);
  doc.setFontSize(14.5);
  doc.text('TERM SHEET & STRUKTUR KERJA SAMA INVESTASI WTE 300 TPD', 14, 20);
  doc.setFontSize(9.5);
  doc.setTextColor(167, 243, 208);
  doc.text(
    `Status Dokumen: ${termSheet.status.toUpperCase()}  |  Tanggal: ${termSheet.documentDate}`,
    14,
    29
  );

  // Legal Framing Notice
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8);
  doc.text(
    'SIFAT DOKUMEN: Term Sheet ini merupakan dokumen kesepakatan awal. Sifat mengikat atau tidak mengikat setiap klausul dinyatakan secara tegas pada matriks klausul. Ketentuan final tunduk pada pemeriksaan hukum (legal review) dan penandatanganan perjanjian definitif.',
    14,
    46,
    { maxWidth: 182 }
  );

  // A. Struktur Kepemilikan SPV & D. Parameter Proyek
  doc.setFontSize(10.5);
  doc.text('A. Struktur Kepemilikan SPV Permanen & D. Parameter Proyek', 14, 60);

  autoTable(doc, {
    startY: 63,
    head: [['Pemegang Saham SPV', 'Porsi Saham Permanen', 'Parameter Utama Proyek', 'Nilai']],
    body: [
      ['BUMD / Mitra Pemerintah Daerah', '8% (Permanen)', 'Kapasitas Pengolahan', `${formatNumberID(config.operations.capacityTpd, 0)} ton/hari`],
      ['Investor', '62% (Permanen)', 'Hari Operasi Tahunan', `${formatNumberID(config.operations.operatingDays, 0)} hari/tahun`],
      ['Developer (PT. Foresyndo Global Indonesia)', '30% (Permanen)', 'Tipping Fee Pengolahan (Terpisah)', `${formatIDRExact(config.pricing.tippingFeePerTon)}/ton`],
      ['Total Kepemilikan SPV', '100%', 'Jasa Pelayanan Pemda (Terpisah)', `${formatIDRExact(config.pricing.pemdaTransportFeePerTon)}/ton`],
      ['Kebijakan Dividen / Ditahan', '60% Dividen / 40% Ditahan', 'Dasar Pembagian Dividen', 'RUPS & Peraturan Perseroan'],
    ],
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
  });

  // B. Kontribusi Pendanaan Investor
  const afterAY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  doc.setFontSize(10.5);
  doc.text('B. Kontribusi Pendanaan Investor & Jadwal Penyetoran Modal', 14, afterAY);

  autoTable(doc, {
    startY: afterAY + 3,
    head: [['Komponen Kontribusi Modal', 'Lingkup Pendanaan', 'Nilai Indikatif (Rp)']],
    body: [
      ...termSheet.capitalItems.map((c) => [c.label, c.scope, formatIDRExact(c.amount)]),
      ['TOTAL KONTIBUSI MODAL INDIKATIF', 'Tunduk pada kesepakatan final SHA', formatIDRExact(totalCapital)],
    ],
    theme: 'grid',
    headStyles: { fillColor: emerald, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.6 },
    columnStyles: { 2: { halign: 'right' } },
  });

  const afterBY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  autoTable(doc, {
    startY: afterBY,
    head: [['Tahap Penyetoran (Tranche)', 'Syarat Pencairan / Milestone', 'Porsi', 'Target Waktu']],
    body: termSheet.tranches.map((t) => [
      t.trancheName,
      t.milestoneTrigger,
      `${t.allocationPercent}%`,
      t.targetTimeline,
    ]),
    theme: 'striped',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 7.8 },
    bodyStyles: { fontSize: 7.4 },
    columnStyles: { 2: { halign: 'right' } },
  });

  // Page 2: Governance, Binding Nature, Stages, Signatures
  doc.addPage();
  doc.setFontSize(10.5);
  doc.text('E. Ringkasan Tata Kelola SPV & Sifat Mengikat / Tidak Mengikat Klausul', 14, 16);

  autoTable(doc, {
    startY: 19,
    head: [['Klausul Term Sheet', 'Sifat Hukum', 'Keterangan']],
    body: TERM_SHEET_BINDING_MATRIX.map((b) => [b.clause, b.nature, b.explanation]),
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.4 },
  });

  const afterBindY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  doc.setFontSize(10.5);
  doc.text('F. Tahapan Penyelesaian Dokumen & Transaksi (8 Tahap)', 14, afterBindY);

  autoTable(doc, {
    startY: afterBindY + 3,
    head: [['No', 'Tahapan Dokumen', 'Keterangan', 'Status']],
    body: termSheet.stages.map((s) => [
      String(s.step),
      s.title,
      s.description,
      s.completed ? 'Selesai' : 'Dalam Proses',
    ]),
    theme: 'striped',
    headStyles: { fillColor: emerald, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.3 },
  });

  const afterStageY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  doc.setFontSize(10.5);
  doc.text('G. Kolom Persetujuan & Tanda Tangan Para Pihak', 14, afterStageY);

  autoTable(doc, {
    startY: afterStageY + 3,
    head: [['Pihak', 'Saham', 'Status Persetujuan', 'Penandatangan & Jabatan', 'Tanggal']],
    body: termSheet.approvals.map((a) => [
      `${a.entityName}\n(${a.partyId.toUpperCase()})`,
      `${a.sharePercent}%`,
      a.approvalStatus,
      `${a.signatoryName || '[Nama Penandatangan]'}\n${a.signatoryTitle}`,
      a.signedDate || '[Tanggal]',
    ]),
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, minCellHeight: 14 },
  });

  doc.save(`Foresyndo_WTE_Term_Sheet_${termSheet.status.replace(/\s+/g, '_')}.pdf`);
}

function makeDocxTableCell(text: string, bold = false, shaded = false): TableCell {
  return new TableCell({
    shading: shaded ? { fill: '0B192C' } : undefined,
    margins: { top: 90, bottom: 90, left: 120, right: 120 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold,
            color: shaded ? 'FFFFFF' : '0F172A',
            size: 19,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

export async function exportTermSheetDOCX(
  config: ProjectConfig,
  termSheet: TermSheetData
): Promise<void> {
  const totalCapital = termSheet.capitalItems.reduce((sum, item) => sum + item.amount, 0);

  const tableBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
    insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
  };

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'TERM SHEET & STRUKTUR KERJA SAMA INVESTASI WTE 300 TPD',
                bold: true,
                size: 28,
                color: '0B192C',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `${config.company.companyName} | No: ${termSheet.documentNumber} | Status: ${termSheet.status.toUpperCase()} | Tanggal: ${termSheet.documentDate}`,
                size: 20,
                color: '059669',
                bold: true,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: 'PEMBERITAHUAN SIFAT DOKUMEN: ',
                bold: true,
                size: 19,
                color: '92400E',
                font: 'Calibri',
              }),
              new TextRun({
                text: 'Term Sheet ini merupakan dokumen kesepakatan awal (pokok-pokok rencana kerja sama investasi). Sifat mengikat atau tidak mengikat setiap klausul dinyatakan secara tegas pada bagian matriks di bawah ini. Seluruh ketentuan final tunduk pada pemeriksaan hukum (legal review), due diligence, dan penandatanganan perjanjian definitif.',
                size: 19,
                color: '334155',
                font: 'Calibri',
              }),
            ],
          }),

          // Section A
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 160, after: 80 },
            children: [new TextRun({ text: 'A. STRUKTUR KEPEMILIKAN SPV PERMANEN', bold: true, color: '0B192C' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: tableBorders,
            rows: [
              new TableRow({
                children: [
                  makeDocxTableCell('Pemegang Saham SPV', true, true),
                  makeDocxTableCell('Porsi Saham', true, true),
                  makeDocxTableCell('Sifat Kepemilikan', true, true),
                ],
              }),
              new TableRow({
                children: [
                  makeDocxTableCell('BUMD / Mitra Pemerintah Daerah'),
                  makeDocxTableCell('8%', true),
                  makeDocxTableCell('Saham Permanen SPV'),
                ],
              }),
              new TableRow({
                children: [
                  makeDocxTableCell('Investor'),
                  makeDocxTableCell('62%', true),
                  makeDocxTableCell('Saham Permanen SPV'),
                ],
              }),
              new TableRow({
                children: [
                  makeDocxTableCell('Developer — PT. Foresyndo Global Indonesia'),
                  makeDocxTableCell('30%', true),
                  makeDocxTableCell('Saham Permanen SPV'),
                ],
              }),
            ],
          }),

          // Section B
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 80 },
            children: [new TextRun({ text: 'B. KONTRIBUSI PENDANAAN INVESTOR & JADWAL SETORAN', bold: true, color: '0B192C' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: tableBorders,
            rows: [
              new TableRow({
                children: [
                  makeDocxTableCell('Komponen Kontribusi Modal', true, true),
                  makeDocxTableCell('Lingkup', true, true),
                  makeDocxTableCell('Nilai Indikatif (Rp)', true, true),
                ],
              }),
              ...termSheet.capitalItems.map(
                (c) =>
                  new TableRow({
                    children: [
                      makeDocxTableCell(c.label, true),
                      makeDocxTableCell(c.scope),
                      makeDocxTableCell(formatIDRExact(c.amount), true),
                    ],
                  })
              ),
              new TableRow({
                children: [
                  makeDocxTableCell('TOTAL KONTRIBUSI MODAL INDIKATIF', true),
                  makeDocxTableCell('Dapat disesuaikan dengan kesepakatan final'),
                  makeDocxTableCell(formatIDRExact(totalCapital), true),
                ],
              }),
            ],
          }),

          // Section C & D
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 80 },
            children: [new TextRun({ text: 'C. KEBIJAKAN DIVIDEN & D. PARAMETER PROYEK', bold: true, color: '0B192C' })],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: '• Kebijakan Dividen: 60% laba bersih yang dapat dibagikan dialokasikan untuk dividen (dibagi proporsional: BUMD 8%, Investor 62%, Developer 30%), dan 40% ditahan sebagai laba ditahan (retained earnings) perusahaan. Semua pembagian dividen mengikuti ketentuan hukum, cadangan wajib, kewajiban perusahaan, dan keputusan RUPS.',
                size: 19,
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: `• Parameter Proyek: Kapasitas ${formatNumberID(config.operations.capacityTpd, 0)} ton/hari | Operasi ${formatNumberID(config.operations.operatingDays, 0)} hari/tahun | Tipping fee Rp${formatNumberID(config.pricing.tippingFeePerTon, 0)}/ton (terpisah) | Jasa pelayanan Pemda Rp${formatNumberID(config.pricing.pemdaTransportFeePerTon, 0)}/ton (terpisah).`,
                size: 19,
              }),
            ],
          }),

          // Section E: Governance
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
            children: [new TextRun({ text: 'E. TATA KELOLA SPV & SIFAT KLAUSUL', bold: true, color: '0B192C' })],
          }),
          ...TERM_SHEET_GOVERNANCE_RULES.flatMap((g) => [
            new Paragraph({
              spacing: { before: 100, after: 40 },
              children: [new TextRun({ text: g.title, bold: true, size: 20, color: '0B192C' })],
            }),
            ...g.items.map(
              (item) =>
                new Paragraph({
                  spacing: { after: 40 },
                  children: [new TextRun({ text: `  - ${item}`, size: 19 })],
                })
            ),
          ]),
          new Paragraph({
            spacing: { before: 140, after: 60 },
            children: [new TextRun({ text: 'Matriks Sifat Mengikat / Tidak Mengikat Klausul:', bold: true, size: 20 })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: tableBorders,
            rows: [
              new TableRow({
                children: [
                  makeDocxTableCell('Klausul', true, true),
                  makeDocxTableCell('Sifat Hukum', true, true),
                  makeDocxTableCell('Keterangan', true, true),
                ],
              }),
              ...TERM_SHEET_BINDING_MATRIX.map(
                (b) =>
                  new TableRow({
                    children: [
                      makeDocxTableCell(b.clause, true),
                      makeDocxTableCell(b.nature, true),
                      makeDocxTableCell(b.explanation),
                    ],
                  })
              ),
            ],
          }),

          // Section F: Stages
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 80 },
            children: [new TextRun({ text: 'F. TAHAPAN PENYELESAIAN DOKUMEN (8 TAHAP)', bold: true, color: '0B192C' })],
          }),
          ...termSheet.stages.map(
            (s) =>
              new Paragraph({
                spacing: { after: 40 },
                children: [
                  new TextRun({
                    text: `${s.step}. ${s.title} [${s.completed ? 'Selesai' : 'Dalam Proses'}] — ${s.description}`,
                    size: 19,
                  }),
                ],
              })
          ),

          // Section G: Approvals & Signatures
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240, after: 80 },
            children: [new TextRun({ text: 'G. KOLOM PERSETUJUAN & TANDA TANGAN PARA PIHAK', bold: true, color: '0B192C' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: tableBorders,
            rows: [
              new TableRow({
                children: [
                  makeDocxTableCell('Pihak & Kepemilikan', true, true),
                  makeDocxTableCell('Status Persetujuan', true, true),
                  makeDocxTableCell('Nama & Jabatan Penandatangan', true, true),
                  makeDocxTableCell('Tanda Tangan & Tanggal', true, true),
                ],
              }),
              ...termSheet.approvals.map(
                (a) =>
                  new TableRow({
                    children: [
                      makeDocxTableCell(`${a.entityName} (${a.sharePercent}%)`, true),
                      makeDocxTableCell(a.approvalStatus),
                      makeDocxTableCell(`${a.signatoryName || '[Nama Lengkap]'}\n${a.signatoryTitle}`),
                      makeDocxTableCell(`Tanda Tangan:\n\nTanggal: ${a.signedDate || '___/___/202_'}`),
                    ],
                  })
              ),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Foresyndo_WTE_Term_Sheet_${termSheet.status.replace(/\s+/g, '_')}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportShaPDF(config: ProjectConfig, sha: ShaData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const navy: [number, number, number] = [11, 25, 44];
  const emerald: [number, number, number] = [5, 150, 105];

  doc.setFillColor(...navy);
  doc.rect(0, 0, 210, 40, 'F');
  doc.setFillColor(...emerald);
  doc.rect(0, 40, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text(`${sha.spvName} · ${sha.documentNumber}`, 14, 11);
  doc.setFontSize(14);
  doc.text('SHAREHOLDERS AGREEMENT (SHA) — PERJANJIAN PEMEGANG SAHAM', 14, 20);
  doc.setFontSize(9.5);
  doc.text('Proyek Integrated Waste to Energy (WTE) – 300 Ton Per Day', 14, 27);
  doc.setTextColor(167, 243, 208);
  doc.text(`Status Dokumen: ${sha.status.toUpperCase()}  |  Tanggal: ${sha.documentDate}`, 14, 34);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8);
  doc.text(
    'CATATAN KONSISTENSI & PENANDAAN KLAUSUL: Rancangan SHA ini disusun selaras dengan Term Sheet, Anggaran Dasar SPV (UU PT No. 40/2007), dan Perjanjian Kerja Sama (PKS) Pemerintah Daerah. Klausul bertanda [Perlu Negosiasi] atau [Perlu Pemeriksaan Hukum] wajib ditinjau sebelum penandatanganan final.',
    14,
    48,
    { maxWidth: 182 }
  );

  doc.setFontSize(10);
  doc.text('Identitas & Kedudukan Para Pemegang Saham Permanen SPV', 14, 62);
  autoTable(doc, {
    startY: 65,
    head: [['Pemegang Saham', 'Porsi', 'Entitas & Dasar Hukum / Domisili', 'Pejabat & Status']],
    body: sha.parties.map((p) => [
      p.partyId.toUpperCase(),
      `${p.sharePercent}%`,
      `${p.entityName}\n${p.legalBasisOrRegNumber}\n${p.domicileAddress}`,
      `${p.signatoryName || '[Nama Pejabat]'}\n${p.signatoryTitle} (${p.approvalStatus})`,
    ]),
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 7.8 },
    bodyStyles: { fontSize: 7.3 },
  });

  const afterPartiesY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  doc.setFontSize(10);
  doc.text('Rancangan Pasal-Pasal Shareholders Agreement (Pasal 1 s.d. Pasal 15)', 14, afterPartiesY);

  autoTable(doc, {
    startY: afterPartiesY + 3,
    head: [['Pasal', 'Pokok Pengaturan & Isi Ketentuan', 'Status Review & Pemeriksaan Hukum']],
    body: sha.clauses.map((c) => [
      `Pasal ${c.articleNumber}\n${c.title}`,
      c.paragraphs.join('\n\n'),
      `[${c.reviewFlag.toUpperCase()}]\nRef: ${c.consistencyRef}\n\n${c.legalReviewNote}`,
    ]),
    theme: 'grid',
    headStyles: { fillColor: emerald, textColor: 255, fontSize: 7.8 },
    bodyStyles: { fontSize: 7.1, valign: 'top' },
    columnStyles: {
      0: { cellWidth: 34, fontStyle: 'bold' },
      1: { cellWidth: 96 },
      2: { cellWidth: 52 },
    },
  });

  doc.addPage();
  doc.setFontSize(10.5);
  doc.text('Halaman Pengesahan & Tanda Tangan Para Pemegang Saham', 14, 18);
  doc.setFontSize(8.5);
  doc.text(
    `Disiapkan bersama ${config.company.companyName} untuk proyek ${config.company.projectName}.`,
    14,
    24
  );

  autoTable(doc, {
    startY: 30,
    head: [['Pihak Pemegang Saham', 'Kepemilikan', 'Nama & Jabatan Penandatangan', 'Tanggal & Tanda Tangan']],
    body: sha.parties.map((p) => [
      `${p.entityName}\n(${p.partyId.toUpperCase()})`,
      `${p.sharePercent}% Permanen`,
      `${p.signatoryName || '_________________________'}\n${p.signatoryTitle}`,
      `Tanggal: ${p.signedDate || '____ / ____ / 202_'}\n\n\n[Tanda Tangan & Stempel]`,
    ]),
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8, minCellHeight: 28 },
  });

  doc.save(`Foresyndo_WTE_SHA_${sha.status.replace(/\s+/g, '_')}.pdf`);
}

export async function exportShaDOCX(config: ProjectConfig, sha: ShaData): Promise<void> {
  const tableBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
    insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
  };

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'SHAREHOLDERS AGREEMENT (SHA) — PERJANJIAN PEMEGANG SAHAM',
                bold: true,
                size: 28,
                color: '0B192C',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 160 },
            children: [
              new TextRun({
                text: `${sha.spvName} | ${config.company.projectName} | No: ${sha.documentNumber} | Status: ${sha.status.toUpperCase()} | Tanggal: ${sha.documentDate}`,
                size: 19,
                bold: true,
                color: '059669',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: 'PERNYATAAN KONSISTENSI & PENANDAAN HUKUM: ',
                bold: true,
                size: 19,
                color: '92400E',
                font: 'Calibri',
              }),
              new TextRun({
                text: 'Rancangan SHA ini diselaraskan dengan Term Sheet, Anggaran Dasar SPV, dan Perjanjian Kerja Sama Pemerintah Daerah (300 TPD, 330 hari/tahun, Tipping Fee Rp600.000/ton dan Jasa Pelayanan Pemda Rp230.000/ton secara terpisah). Klausul bertanda [PERLU NEGOSIASI] dan/atau [PERLU PEMERIKSAAN HUKUM] menandai ketentuan yang masih wajib difinalisasi para pihak dan konsultan hukum sebelum penandatanganan definitif.',
                size: 19,
                color: '334155',
                font: 'Calibri',
              }),
            ],
          }),

          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 140, after: 80 },
            children: [
              new TextRun({
                text: 'IDENTITAS & STRUKTUR KEPEMILIKAN PERMANEN PARA PEMEGANG SAHAM',
                bold: true,
                color: '0B192C',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: tableBorders,
            rows: [
              new TableRow({
                children: [
                  makeDocxTableCell('Pihak & Saham Permanen', true, true),
                  makeDocxTableCell('Nama Entitas & Legalitas', true, true),
                  makeDocxTableCell('Domisili Hukum', true, true),
                  makeDocxTableCell('Status Persetujuan', true, true),
                ],
              }),
              ...sha.parties.map(
                (p) =>
                  new TableRow({
                    children: [
                      makeDocxTableCell(`${p.partyId.toUpperCase()} (${p.sharePercent}%)`, true),
                      makeDocxTableCell(`${p.entityName}\n${p.legalBasisOrRegNumber}`),
                      makeDocxTableCell(p.domicileAddress),
                      makeDocxTableCell(p.approvalStatus, true),
                    ],
                  })
              ),
            ],
          }),

          ...sha.clauses.flatMap((c) => [
            new Paragraph({
              heading: HeadingLevel.HEADING_2,
              spacing: { before: 220, after: 60 },
              children: [
                new TextRun({
                  text: `PASAL ${c.articleNumber} — ${c.title.toUpperCase()}`,
                  bold: true,
                  color: '0B192C',
                }),
              ],
            }),
            new Paragraph({
              spacing: { after: 60 },
              children: [
                new TextRun({
                  text: `[${c.reviewFlag.toUpperCase()} · Referensi: ${c.consistencyRef}] `,
                  bold: true,
                  size: 18,
                  color: c.reviewFlag === 'Selaras Term Sheet' ? '059669' : 'B45309',
                  font: 'Calibri',
                }),
                new TextRun({
                  text: c.legalReviewNote,
                  italics: true,
                  size: 18,
                  color: '475569',
                  font: 'Calibri',
                }),
              ],
            }),
            ...c.paragraphs.map(
              (para) =>
                new Paragraph({
                  spacing: { after: 70 },
                  children: [
                    new TextRun({
                      text: para,
                      size: 19,
                      color: '0F172A',
                      font: 'Calibri',
                    }),
                  ],
                })
            ),
          ]),

          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 260, after: 80 },
            children: [
              new TextRun({
                text: 'KOLOM PENGESAHAN & TANDA TANGAN PARA PIHAK',
                bold: true,
                color: '0B192C',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: tableBorders,
            rows: [
              new TableRow({
                children: [
                  makeDocxTableCell('Pemegang Saham', true, true),
                  makeDocxTableCell('Pejabat Berwenang', true, true),
                  makeDocxTableCell('Status & Tanggal', true, true),
                  makeDocxTableCell('Tanda Tangan & Stempel', true, true),
                ],
              }),
              ...sha.parties.map(
                (p) =>
                  new TableRow({
                    children: [
                      makeDocxTableCell(`${p.entityName}\n(${p.sharePercent}% Saham Permanen)`, true),
                      makeDocxTableCell(`${p.signatoryName || '[Nama Pejabat]'}\n${p.signatoryTitle}`),
                      makeDocxTableCell(`${p.approvalStatus}\nTanggal: ${p.signedDate || '___/___/202_'}`),
                      makeDocxTableCell('\n\n\n[Tanda Tangan & Meterai]'),
                    ],
                  })
              ),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Foresyndo_WTE_SHA_${sha.status.replace(/\s+/g, '_')}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportLegalDueDiligencePDF(
  config: ProjectConfig,
  docs: LegalDocumentCategory[],
  auditLogs: LegalAuditLogEntry[],
  viewerRole: LegalRole,
  actorLabel: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const navy: [number, number, number] = [11, 25, 44];
  const emerald: [number, number, number] = [5, 150, 105];

  const totalCount = docs.length;
  const verifiedCount = docs.filter((d) => d.status === 'Terverifikasi').length;
  const uploadedCount = docs.filter((d) => d.status !== 'Belum Diunggah').length;
  const completenessPercent = totalCount > 0 ? Math.round((verifiedCount / totalCount) * 100) : 0;
  const generatedDate = new Date().toISOString().slice(0, 10);

  doc.setFillColor(...navy);
  doc.rect(0, 0, 210, 40, 'F');
  doc.setFillColor(...emerald);
  doc.rect(0, 40, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text(`${config.company.companyName} · ${config.company.projectName}`, 14, 11);
  doc.setFontSize(14);
  doc.text('LAPORAN LEGAL DUE DILIGENCE PERUSAHAAN', 14, 20);
  doc.setFontSize(9);
  doc.setTextColor(167, 243, 208);
  doc.text(
    `Diakses oleh: ${actorLabel} (${viewerRole})  |  Tanggal: ${generatedDate}  |  Kelengkapan Terverifikasi: ${completenessPercent}% (${verifiedCount}/${totalCount})`,
    14,
    29
  );
  doc.setTextColor(253, 230, 138);
  doc.setFontSize(7.8);
  doc.text(
    'DOKUMEN RAHASIA · SELURUH INFORMASI BERASAL DARI DOKUMEN ASLI YANG DIUNGGAH KE BRANKAS LEGAL',
    14,
    36
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.text(
    `Ringkasan Kesiapan Legalitas: ${uploadedCount} dari ${totalCount} kategori telah memiliki dokumen unggahan (${verifiedCount} Terverifikasi). Nomor akta, NIB, NPWP, dan perizinan hanya dicantumkan apabila berasal dari dokumen autentik yang diunggah.`,
    14,
    49,
    { maxWidth: 182 }
  );

  autoTable(doc, {
    startY: 58,
    head: [
      [
        'No',
        'Kategori Legalitas',
        'Status',
        'No. Dokumen & Penerbit (Asli)',
        'Terbit / Berlaku',
        'Catatan Pemeriksaan Legal',
      ],
    ],
    body: docs.map((d) => [
      String(d.orderNumber),
      `${d.categoryTitle}\n(${d.confidentiality})`,
      d.status,
      d.fileName
        ? `${d.documentNumber || 'Mengacu berkas terunggah'}\n${d.issuingAuthority || '-'}\nBerkas: ${d.fileName}`
        : 'Belum ada dokumen asli diunggah',
      d.issueDate || d.expiryDate
        ? `Terbit: ${d.issueDate || '-'}\nBerlaku: ${d.expiryDate || 'Tidak dibatasi'}`
        : '-',
      d.legalReviewNote || '-',
    ]),
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 7.4 },
    bodyStyles: { fontSize: 7.0, valign: 'top' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 36, fontStyle: 'bold' },
      2: { cellWidth: 22 },
      3: { cellWidth: 44 },
      4: { cellWidth: 28 },
      5: { cellWidth: 44 },
    },
  });

  if (auditLogs.length > 0) {
    const afterTableY =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    const startLogY = afterTableY > 235 ? (doc.addPage(), 18) : afterTableY;
    doc.setFontSize(10);
    doc.text('Riwayat Audit Aktivitas Dokumen (20 Aktivitas Terbaru)', 14, startLogY);

    autoTable(doc, {
      startY: startLogY + 3,
      head: [['Waktu', 'Peran / Aktor', 'Aksi', 'Dokumen', 'Keterangan']],
      body: auditLogs.slice(0, 20).map((log) => [
        new Date(log.timestamp).toLocaleString('id-ID'),
        `${log.actorLabel} (${log.actorRole})`,
        log.action,
        log.documentTitle,
        log.detail,
      ]),
      theme: 'striped',
      headStyles: { fillColor: emerald, textColor: 255, fontSize: 7.3 },
      bodyStyles: { fontSize: 6.9 },
    });
  }

  // Stamp subtle confidential footer watermark across all generated pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(150, 40, 40);
    doc.text(
      `WATERMARK RAHASIA · ${viewerRole.toUpperCase()} (${actorLabel}) · ${generatedDate} · Hal ${i}/${pageCount}`,
      14,
      290
    );
  }

  doc.save(`Foresyndo_Legal_Due_Diligence_${viewerRole}_${generatedDate}.pdf`);
}


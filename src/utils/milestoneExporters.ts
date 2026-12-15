import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  MilestoneAuditEntry,
  MilestoneReportType,
  ProjectConfig,
  ProjectMilestoneWorkspaceData,
} from '../types/project';
import { formatIDRExact, formatNumberID } from './financialEngine';
import {
  computeMilestoneFinancialRow,
  computeMilestoneProgressPercent,
  computeProjectPerformance,
} from './milestoneMetrics';

export const MILESTONE_REPORT_META: Record<
  MilestoneReportType,
  { title: string; subtitle: string; sheetName: string }
> = {
  weekly: {
    title: 'Laporan Progres Mingguan Proyek WTE 300 TPD',
    subtitle: 'Rekapitulasi aktivitas mingguan, status deliverable, dan verifikasi lapangan.',
    sheetName: 'Progres Mingguan',
  },
  monthly: {
    title: 'Laporan Progres Bulanan Implementasi Proyek',
    subtitle: 'Ringkasan capaian lintas bidang (Teknis, Legal, Pendanaan, Pengadaan, Konstruksi).',
    sheetName: 'Progres Bulanan',
  },
  financial: {
    title: 'Laporan Keuangan Proyek & Anggaran Milestone',
    subtitle: 'Perbandingan Anggaran Disetujui, Nilai Kontrak, Rencana vs Realisasi & Sisa Anggaran.',
    sheetName: 'Keuangan Proyek',
  },
  delay: {
    title: 'Laporan Keterlambatan & Deviasi Jadwal',
    subtitle: 'Daftar milestone dengan deviasi jadwal, hari keterlambatan, dan perubahan Gantt.',
    sheetName: 'Laporan Keterlambatan',
  },
  disbursement: {
    title: 'Laporan Penggunaan Dana & Otorisasi Termin',
    subtitle: 'Pelacakan pencairan dana berbasis bukti pekerjaan, verifikasi, dan persetujuan berwenang.',
    sheetName: 'Penggunaan Dana',
  },
  completed: {
    title: 'Laporan Milestone yang Sudah Selesai & Terverifikasi',
    subtitle: 'Milestone yang telah memenuhi syarat kelengkapan bukti kerja dan verifikasi resmi.',
    sheetName: 'Milestone Selesai',
  },
  risk: {
    title: 'Laporan Risiko & Tindak Lanjut Proyek',
    subtitle: 'Identifikasi risiko implementasi, tingkat dampak, pemilik risiko, dan rencana mitigasi.',
    sheetName: 'Risiko & Tindak Lanjut',
  },
};

export function exportGanttChartExcel(
  config: ProjectConfig,
  workspace: ProjectMilestoneWorkspaceData
): void {
  const wb = XLSX.utils.book_new();
  const rows = workspace.milestones.map((m) => {
    const depCodes = m.dependencies
      .map((id) => workspace.milestones.find((x) => x.id === id)?.code || id)
      .join(', ');
    return {
      Kode: m.code,
      'Nama Milestone': m.title,
      'Bidang Utama': m.primaryTrack,
      'Target Mulai (Bln)': `Bulan ${m.targetStartMonth}`,
      'Target Selesai (Bln)': `Bulan ${m.targetEndMonth}`,
      'Tanggal Mulai Target': m.targetStartDate,
      'Tanggal Selesai Target': m.targetEndDate,
      'Durasi (Hari)': m.durationDays,
      'Ketergantungan': depCodes || '-',
      'Critical Path': m.isCriticalPath ? 'Ya' : 'Tidak',
      'Aktual Mulai': m.actualStartDate || '-',
      'Aktual Selesai': m.actualEndDate || '-',
      'Status Milestone': m.status,
      'Progres (%)': computeMilestoneProgressPercent(m),
      'Penanda Keterlambatan': m.isDelayed ? `Terlambat (${m.delayDays} hari)` : 'Tidak Ada Deviasi',
      'Alasan Keterlambatan': m.delayReason || '-',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Gantt Chart 24 Bulan');

  const revRows = workspace.scheduleChanges.map((c) => ({
    Waktu: new Date(c.timestamp).toLocaleString('id-ID'),
    Milestone: c.milestoneTitle,
    'Jadwal Sebelumnya': c.previousRange,
    'Jadwal Baru': c.newRange,
    Alasan: c.reason,
    DiubahOleh: `${c.actorLabel} (${c.actorRole})`,
  }));
  const wsRev = XLSX.utils.json_to_sheet(
    revRows.length > 0 ? revRows : [{ Info: 'Belum ada riwayat perubahan jadwal tercatat.' }]
  );
  XLSX.utils.book_append_sheet(wb, wsRev, 'Riwayat Perubahan Jadwal');

  XLSX.writeFile(
    wb,
    `Foresyndo_WTE_${config.operations.capacityTpd}TPD_Gantt_24_Bulan.xlsx`
  );
}

export function exportGanttChartPDF(
  config: ProjectConfig,
  workspace: ProjectMilestoneWorkspaceData
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const navy: [number, number, number] = [11, 25, 44];
  const emerald: [number, number, number] = [5, 150, 105];

  doc.setFillColor(...navy);
  doc.rect(0, 0, 297, 32, 'F');
  doc.setFillColor(...emerald);
  doc.rect(0, 32, 297, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(`${config.company.companyName} · PROJECT IMPLEMENTATION & FINANCIAL MILESTONE`, 14, 11);
  doc.setFontSize(14);
  doc.text(`PROJECT GANTT CHART 24 BULAN – WTE ${config.operations.capacityTpd} TPD`, 14, 20);
  doc.setFontSize(8.5);
  doc.setTextColor(167, 243, 208);
  doc.text(
    `Kickoff Referensi: ${workspace.kickoffReferenceDate}  |  Status: ${workspace.projectStatus}  |  Catatan: Jadwal 24 bulan adalah estimasi awal, bukan jaminan penyelesaian.`,
    14,
    27
  );

  autoTable(doc, {
    startY: 40,
    head: [
      [
        'Kode',
        'Tahapan Milestone',
        'Target Bln',
        'Tanggal Target',
        'Durasi',
        'Dependensi',
        'Critical Path',
        'Aktual / Progres',
        'Keterlambatan',
      ],
    ],
    body: workspace.milestones.map((m) => {
      const deps =
        m.dependencies.map((id) => workspace.milestones.find((x) => x.id === id)?.code || id).join(', ') ||
        '-';
      return [
        m.code,
        m.title,
        `Bln ${m.targetStartMonth}–${m.targetEndMonth}`,
        `${m.targetStartDate}\ns/d ${m.targetEndDate}`,
        `${m.durationDays} hr`,
        deps,
        m.isCriticalPath ? 'YA' : 'Tidak',
        `${m.actualStartDate || '-'} (${computeMilestoneProgressPercent(m)}%)`,
        m.isDelayed ? `${m.delayDays} hr (${m.delayReason || 'Ada deviasi'})` : 'Tepat Waktu',
      ];
    }),
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.2, valign: 'top' },
  });

  if (workspace.scheduleChanges.length > 0) {
    const afterY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    const startY = afterY > 170 ? (doc.addPage(), 16) : afterY;
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.text('Riwayat Perubahan Jadwal Gantt', 14, startY);
    autoTable(doc, {
      startY: startY + 3,
      head: [['Waktu', 'Milestone', 'Jadwal Lama', 'Jadwal Baru', 'Alasan', 'Aktor']],
      body: workspace.scheduleChanges.slice(0, 15).map((c) => [
        new Date(c.timestamp).toLocaleString('id-ID'),
        c.milestoneTitle,
        c.previousRange,
        c.newRange,
        c.reason,
        `${c.actorLabel} (${c.actorRole})`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: emerald, textColor: 255, fontSize: 7.5 },
      bodyStyles: { fontSize: 7 },
    });
  }

  doc.save(`Foresyndo_WTE_Gantt_24_Bulan_${new Date().toISOString().slice(0, 10)}.pdf`);
}

function buildReportTablePayload(
  reportType: MilestoneReportType,
  workspace: ProjectMilestoneWorkspaceData
): { head: string[]; rows: (string | number)[][] } {
  const perf = computeProjectPerformance(workspace);

  if (reportType === 'weekly' || reportType === 'monthly') {
    const head = [
      'Kode',
      'Milestone',
      'Bidang',
      'Target',
      'Status Milestone',
      'Progres Aktual (%)',
      'Verifikasi',
      'Pasokan / Catatan',
    ];
    const rows = workspace.milestones.map((m) => [
      m.code,
      m.title,
      m.primaryTrack,
      `Bln ${m.targetStartMonth}–${m.targetEndMonth}`,
      m.status,
      `${computeMilestoneProgressPercent(m)}%`,
      m.verificationStatus,
      m.workEvidenceSummary ||
        `${m.tasks.filter((t) => t.status === 'Selesai').length}/${m.tasks.length} sub-pekerjaan selesai`,
    ]);
    if (reportType === 'monthly') {
      rows.push([
        'TOTAL',
        'Ringkasan Progres Lintas Bidang',
        `Teknis ${perf.technicalProgressPercent}% | Legal ${perf.legalProgressPercent}% | Dana ${perf.fundingProgressPercent}%`,
        '24 Bln (Est.)',
        `${perf.completedMilestonesCount}/7 Selesai`,
        `${perf.totalProjectProgressPercent}%`,
        `${perf.verifiedEvidenceCount}/7 Bukti`,
        `Keterlambatan: ${perf.delayedMilestonesCount} milestone`,
      ]);
    }
    return { head, rows };
  }

  if (reportType === 'financial' || reportType === 'disbursement') {
    const head = [
      'Kode',
      'Milestone',
      'Anggaran Disetujui',
      'Nilai Kontrak',
      'Rencana Pencairan',
      'Realisasi Pencairan',
      'Termin (%)',
      'Realisasi (%)',
      'Sisa Anggaran',
      'Bukti & Persetujuan',
    ];
    const rows = workspace.milestones.map((m) => {
      const calc = computeMilestoneFinancialRow(m);
      return [
        m.code,
        m.title,
        formatIDRExact(m.approvedBudget),
        formatIDRExact(m.contractValue),
        formatIDRExact(m.plannedDisbursement),
        formatIDRExact(m.realizedDisbursement),
        `${formatNumberID(m.paymentSchedulePercent, 1)}%`,
        `${formatNumberID(calc.realizationPercent, 1)}%`,
        formatIDRExact(calc.remainingBudget),
        `${m.workEvidenceFileName ? 'Bukti Ada' : 'Belum Ada Bukti'} · ${m.verificationStatus} · ${m.paymentApprovalStatus}`,
      ];
    });
    rows.push([
      'TOTAL',
      'Akumulasi Keseluruhan',
      formatIDRExact(perf.totalApprovedBudget),
      formatIDRExact(perf.totalContractValue),
      formatIDRExact(perf.totalPlannedDisbursement),
      formatIDRExact(perf.totalRealizedDisbursement),
      '-',
      `${formatNumberID(perf.overallRealizationPercent, 1)}%`,
      formatIDRExact(perf.totalRemainingBudget),
      `${perf.verifiedEvidenceCount}/7 Terverifikasi`,
    ]);
    return { head, rows };
  }

  if (reportType === 'delay') {
    const delayed = workspace.milestones.filter((m) => m.isDelayed || m.delayDays > 0 || m.status === 'Tertunda');
    const head = ['Kode', 'Milestone', 'Target Jadwal', 'Status', 'Keterlambatan (Hari)', 'Alasan & Dampak'];
    const rows =
      delayed.length > 0
        ? delayed.map((m) => [
            m.code,
            m.title,
            `Bln ${m.targetStartMonth}–${m.targetEndMonth} (${m.targetStartDate} s/d ${m.targetEndDate})`,
            m.status,
            m.delayDays,
            m.delayReason || 'Menunggu klarifikasi penyebab keterlambatan.',
          ])
        : [['-', 'Belum ada milestone yang tercatat mengalami keterlambatan aktual.', '-', '-', 0, 'Sesuai target awal']];
    return { head, rows };
  }

  if (reportType === 'completed') {
    const completed = workspace.milestones.filter(
      (m) =>
        m.status === 'Selesai' &&
        m.verificationStatus === 'Terverifikasi' &&
        Boolean(m.workEvidenceFileName)
    );
    const head = ['Kode', 'Milestone', 'Tanggal Verifikasi', 'Diverifikasi Oleh', 'Bukti Pekerjaan', 'Realisasi Dana'];
    const rows =
      completed.length > 0
        ? completed.map((m) => [
            m.code,
            m.title,
            m.verifiedAt ? new Date(m.verifiedAt).toLocaleDateString('id-ID') : '-',
            m.verifiedBy || '-',
            m.workEvidenceFileName,
            formatIDRExact(m.realizedDisbursement),
          ])
        : [['-', 'Belum ada milestone yang selesai & terverifikasi dengan bukti pekerjaan.', '-', '-', '-', formatIDRExact(0)]];
    return { head, rows };
  }

  // Risk report
  const head = ['ID', 'Milestone', 'Kategori', 'Tingkat', 'Pemilik Risiko', 'Status', 'Judul & Tindak Lanjut'];
  const rows =
    workspace.risks.length > 0
      ? workspace.risks.map((r) => [
          r.id,
          workspace.milestones.find((m) => m.id === r.milestoneId)?.code || r.milestoneId,
          r.category,
          r.severity,
          r.ownerParty,
          r.status,
          `${r.title} — Mitigasi: ${r.mitigationPlan}`,
        ])
      : [['-', '-', '-', '-', '-', '-', 'Belum ada catatan risiko aktif yang didaftarkan.']];
  return { head, rows };
}

export function exportMilestoneReportExcel(
  reportType: MilestoneReportType,
  workspace: ProjectMilestoneWorkspaceData,
  config: ProjectConfig
): void {
  const meta = MILESTONE_REPORT_META[reportType];
  const { head, rows } = buildReportTablePayload(reportType, workspace);
  const wb = XLSX.utils.book_new();
  const sheetData = [
    [meta.title],
    [`${config.company.companyName} · Proyek WTE ${config.operations.capacityTpd} TPD`],
    [`Tanggal Ekspor: ${new Date().toISOString().slice(0, 10)} · Status Proyek: ${workspace.projectStatus}`],
    [],
    head,
    ...rows,
  ];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, meta.sheetName);

  if (reportType === 'weekly' && workspace.wasteServiceReports.length > 0) {
    const wsBumd = XLSX.utils.json_to_sheet(
      workspace.wasteServiceReports.map((b) => ({
        Tanggal: b.reportDate,
        Periode: b.periodLabel,
        'Pasokan (TPD)': b.wasteVolumeTonPerDay,
        Status: b.cooperationStatus,
        Catatan: b.serviceComplianceNote,
        Pelapor: b.submittedBy,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsBumd, 'Pasokan Sampah BUMD');
  }

  XLSX.writeFile(
    wb,
    `Foresyndo_WTE_${reportType}_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

export function exportMilestoneReportPDF(
  reportType: MilestoneReportType,
  workspace: ProjectMilestoneWorkspaceData,
  config: ProjectConfig,
  recentAuditLogs: MilestoneAuditEntry[] = []
): void {
  const meta = MILESTONE_REPORT_META[reportType];
  const perf = computeProjectPerformance(workspace);
  const { head, rows } = buildReportTablePayload(reportType, workspace);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const navy: [number, number, number] = [11, 25, 44];
  const emerald: [number, number, number] = [5, 150, 105];

  doc.setFillColor(...navy);
  doc.rect(0, 0, 297, 34, 'F');
  doc.setFillColor(...emerald);
  doc.rect(0, 34, 297, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text(`${config.company.companyName} · PROJECT IMPLEMENTATION & FINANCIAL MILESTONE`, 14, 10);
  doc.setFontSize(14);
  doc.text(meta.title.toUpperCase(), 14, 19);
  doc.setFontSize(8.2);
  doc.setTextColor(167, 243, 208);
  doc.text(
    `Proyek: WTE ${config.operations.capacityTpd} TPD (${config.operations.operatingDays} hari/thn)  |  SPV: ${workspace.spvStructureSummary}  |  Progres Total: ${perf.totalProjectProgressPercent}%  |  Tanggal: ${new Date().toISOString().slice(0, 10)}`,
    14,
    26
  );
  doc.setTextColor(253, 230, 138);
  doc.text(
    'Ketentuan: Jadwal 24 bulan estimasi awal · Progres & pencairan hanya dihitung setelah bukti kerja terverifikasi.',
    14,
    31
  );

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.text(meta.subtitle, 14, 42);

  autoTable(doc, {
    startY: 46,
    head: [head],
    body: rows.map((r) => r.map((c) => String(c))),
    theme: 'grid',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 7.4 },
    bodyStyles: { fontSize: 7.2, valign: 'top' },
  });

  if (recentAuditLogs.length > 0) {
    const afterY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    const startY = afterY > 170 ? (doc.addPage(), 16) : afterY;
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Riwayat Perubahan & Persetujuan Terbaru', 14, startY);
    autoTable(doc, {
      startY: startY + 3,
      head: [['Waktu', 'Aktor', 'Modul', 'Objek', 'Aktivitas']],
      body: recentAuditLogs.slice(0, 12).map((l) => [
        new Date(l.timestamp).toLocaleString('id-ID'),
        `${l.actorLabel} (${l.actorRole})`,
        l.section,
        l.targetTitle,
        l.detail,
      ]),
      theme: 'striped',
      headStyles: { fillColor: emerald, textColor: 255, fontSize: 7.2 },
      bodyStyles: { fontSize: 6.8 },
    });
  }

  doc.save(`Foresyndo_WTE_Laporan_${reportType}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

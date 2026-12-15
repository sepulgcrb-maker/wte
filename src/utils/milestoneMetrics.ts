import type {
  MilestoneTrackCategory,
  ProjectMilestoneItem,
  ProjectMilestoneWorkspaceData,
} from '../types/project';

export interface ComputedMilestoneFinancialRow {
  milestoneId: string;
  remainingBudget: number; // Sisa Anggaran = Anggaran Disetujui - Realisasi Pengeluaran
  realizationPercent: number; // Realisasi Pengeluaran / Anggaran Disetujui x 100%
  isPaymentReady: boolean; // Hanya true jika bukti pekerjaan + verifikasi + persetujuan berwenang tersedia
}

export interface ComputedProjectPerformance {
  totalProjectProgressPercent: number;
  technicalProgressPercent: number;
  legalProgressPercent: number;
  fundingProgressPercent: number;
  constructionProgressPercent: number;
  procurementProgressPercent: number;
  totalApprovedBudget: number;
  totalContractValue: number;
  totalPlannedDisbursement: number;
  totalRealizedDisbursement: number;
  totalRemainingBudget: number;
  overallRealizationPercent: number;
  completedMilestonesCount: number;
  delayedMilestonesCount: number;
  verifiedEvidenceCount: number;
  approvedDocumentsCount: number;
}

export function computeMilestoneFinancialRow(
  ms: ProjectMilestoneItem
): ComputedMilestoneFinancialRow {
  const remainingBudget = ms.approvedBudget - ms.realizedDisbursement;
  const realizationPercent =
    ms.approvedBudget > 0 ? (ms.realizedDisbursement / ms.approvedBudget) * 100 : 0;

  const hasEvidence = Boolean(ms.workEvidenceFileName);
  const isVerified = ms.verificationStatus === 'Terverifikasi';
  const hasAuthorityApproval = Boolean(ms.paymentApprovedBy) && (
    ms.paymentApprovalStatus === 'Disetujui Investor' ||
    ms.paymentApprovalStatus === 'Siap Diproses' ||
    ms.paymentApprovalStatus === 'Disetujui Lengkap'
  );

  return {
    milestoneId: ms.id,
    remainingBudget,
    realizationPercent,
    isPaymentReady: hasEvidence && isVerified && hasAuthorityApproval,
  };
}

export function computeMilestoneProgressPercent(ms: ProjectMilestoneItem): number {
  if (!ms.tasks || ms.tasks.length === 0) return 0;
  // Jika milestone sudah berstatus Selesai dan Terverifikasi dengan bukti -> 100%
  if (
    ms.status === 'Selesai' &&
    ms.verificationStatus === 'Terverifikasi' &&
    Boolean(ms.workEvidenceFileName)
  ) {
    return 100;
  }
  const sum = ms.tasks.reduce((acc, t) => acc + Math.min(100, Math.max(0, t.progressPercent)), 0);
  return Math.round((sum / ms.tasks.length) * 10) / 10;
}

function computeTrackProgress(
  milestones: ProjectMilestoneItem[],
  track: MilestoneTrackCategory
): number {
  const matchingTasks = milestones.flatMap((m) =>
    m.tasks.filter((t) => t.track === track)
  );
  if (matchingTasks.length === 0) return 0;
  const sum = matchingTasks.reduce(
    (acc, t) => acc + Math.min(100, Math.max(0, t.progressPercent)),
    0
  );
  return Math.round((sum / matchingTasks.length) * 10) / 10;
}

export function computeProjectPerformance(
  ws: ProjectMilestoneWorkspaceData
): ComputedProjectPerformance {
  const allTasks = ws.milestones.flatMap((m) => m.tasks);
  const totalProjectProgressPercent =
    allTasks.length > 0
      ? Math.round(
          (allTasks.reduce((acc, t) => acc + Math.min(100, Math.max(0, t.progressPercent)), 0) /
            allTasks.length) *
            10
        ) / 10
      : 0;

  const totalApprovedBudget = ws.milestones.reduce((acc, m) => acc + m.approvedBudget, 0);
  const totalContractValue = ws.milestones.reduce((acc, m) => acc + m.contractValue, 0);
  const totalPlannedDisbursement = ws.milestones.reduce((acc, m) => acc + m.plannedDisbursement, 0);
  const totalRealizedDisbursement = ws.milestones.reduce(
    (acc, m) => acc + m.realizedDisbursement,
    0
  );
  const totalRemainingBudget = totalApprovedBudget - totalRealizedDisbursement;
  const overallRealizationPercent =
    totalApprovedBudget > 0 ? (totalRealizedDisbursement / totalApprovedBudget) * 100 : 0;

  const completedMilestonesCount = ws.milestones.filter(
    (m) =>
      m.status === 'Selesai' &&
      m.verificationStatus === 'Terverifikasi' &&
      Boolean(m.workEvidenceFileName)
  ).length;

  const delayedMilestonesCount = ws.milestones.filter(
    (m) => m.isDelayed || m.status === 'Tertunda'
  ).length;

  const verifiedEvidenceCount = ws.milestones.filter(
    (m) => m.verificationStatus === 'Terverifikasi' && Boolean(m.workEvidenceFileName)
  ).length;

  const approvedDocumentsCount = ws.documents.filter((d) => d.status === 'Approved').length;

  return {
    totalProjectProgressPercent,
    technicalProgressPercent: computeTrackProgress(ws.milestones, 'Teknis'),
    legalProgressPercent: computeTrackProgress(ws.milestones, 'Legal'),
    fundingProgressPercent: computeTrackProgress(ws.milestones, 'Pendanaan'),
    constructionProgressPercent: computeTrackProgress(ws.milestones, 'Konstruksi'),
    procurementProgressPercent: computeTrackProgress(ws.milestones, 'Pengadaan'),
    totalApprovedBudget,
    totalContractValue,
    totalPlannedDisbursement,
    totalRealizedDisbursement,
    totalRemainingBudget,
    overallRealizationPercent,
    completedMilestonesCount,
    delayedMilestonesCount,
    verifiedEvidenceCount,
    approvedDocumentsCount,
  };
}

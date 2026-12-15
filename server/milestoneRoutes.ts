import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_MILESTONE_WORKSPACE } from '../src/data/defaultMilestoneData.ts';
import type {
  DocumentMilestoneStatus,
  GanttScheduleChangeEntry,
  LegalRole,
  MilestoneAuditEntry,
  MilestoneDocumentItem,
  MilestoneTaskItem,
  MilestoneTaskStatus,
  MilestoneTrackCategory,
  MilestoneUserEntry,
  MilestoneVerificationStatus,
  PaymentApprovalStatus,
  ProjectMilestoneItem,
  ProjectMilestoneWorkspaceData,
  ProjectRiskItem,
  WasteServiceReportItem,
} from '../src/types/project.ts';

export interface MilestoneRouteDeps {
  dataDir: string;
  ensureDataDir: () => Promise<void>;
  verifyLegalSession: (
    authHeader?: string
  ) => { role: LegalRole; actorLabel: string; jti: string; exp: number } | null;
  requireLegalAuth: (req: Request, res: Response, next: NextFunction) => void;
  requireLegalRoles: (roles: LegalRole[]) => (req: Request, res: Response, next: NextFunction) => void;
  detectAllowedFileMagic: (buffer: Buffer, ext: string) => string | null;
  applyPdfWatermark: (inputBytes: Buffer, watermarkLine: string) => Promise<Uint8Array>;
  sanitizeFiniteNumber: (value: unknown, fallback: number, min?: number) => number;
  sanitizeString: (value: unknown, fallback: string, maxLen?: number) => string;
}

interface MilestoneAuthedRequest extends Request {
  legalSession?: { role: LegalRole; actorLabel: string; jti: string; exp: number };
}

const VALID_TRACKS: MilestoneTrackCategory[] = [
  'Teknis',
  'Legal',
  'Pendanaan',
  'Konstruksi',
  'Pengadaan',
];

const VALID_TASK_STATUSES: MilestoneTaskStatus[] = [
  'Belum Dimulai',
  'Dalam Proses',
  'Menunggu Verifikasi',
  'Selesai',
  'Tertunda',
];

const VALID_DOC_STATUSES: DocumentMilestoneStatus[] = [
  'Draft',
  'Under Review',
  'Approved',
  'Rejected',
  'Expired',
];

const VALID_ROLES: LegalRole[] = ['Admin', 'BUMD', 'Investor', 'Developer'];

export function registerMilestoneRoutes(app: Express, deps: MilestoneRouteDeps): void {
  const WORKSPACE_FILE = path.join(deps.dataDir, 'milestone-workspace.json');
  const AUDIT_FILE = path.join(deps.dataDir, 'milestone-audit-log.json');
  const VAULT_DIR = path.join(deps.dataDir, 'milestone-vault');

  function resolveVaultPath(storedName: string): string | null {
    if (!storedName || storedName.includes('..') || path.isAbsolute(storedName)) {
      return null;
    }
    const base = path.resolve(VAULT_DIR);
    const target = path.resolve(base, storedName);
    if (!target.startsWith(base + path.sep)) return null;
    return target;
  }

  async function readWorkspace(): Promise<ProjectMilestoneWorkspaceData> {
    await deps.ensureDataDir();
    await fs.mkdir(VAULT_DIR, { recursive: true });
    try {
      const raw = await fs.readFile(WORKSPACE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ProjectMilestoneWorkspaceData>;
      return {
        ...DEFAULT_MILESTONE_WORKSPACE,
        ...parsed,
        milestones:
          Array.isArray(parsed.milestones) && parsed.milestones.length === 7
            ? parsed.milestones
            : DEFAULT_MILESTONE_WORKSPACE.milestones,
        documents:
          Array.isArray(parsed.documents) && parsed.documents.length === 14
            ? parsed.documents
            : DEFAULT_MILESTONE_WORKSPACE.documents,
        risks: Array.isArray(parsed.risks) ? parsed.risks : [],
        wasteServiceReports: Array.isArray(parsed.wasteServiceReports)
          ? parsed.wasteServiceReports
          : [],
        scheduleChanges: Array.isArray(parsed.scheduleChanges) ? parsed.scheduleChanges : [],
        users:
          Array.isArray(parsed.users) && parsed.users.length > 0
            ? parsed.users
            : DEFAULT_MILESTONE_WORKSPACE.users,
        responsibilities:
          Array.isArray(parsed.responsibilities) && parsed.responsibilities.length === 4
            ? parsed.responsibilities
            : DEFAULT_MILESTONE_WORKSPACE.responsibilities,
      };
    } catch {
      await writeWorkspace(DEFAULT_MILESTONE_WORKSPACE);
      return DEFAULT_MILESTONE_WORKSPACE;
    }
  }

  async function writeWorkspace(data: ProjectMilestoneWorkspaceData): Promise<ProjectMilestoneWorkspaceData> {
    await deps.ensureDataDir();
    const payload: ProjectMilestoneWorkspaceData = {
      ...data,
      updatedAt: new Date().toISOString(),
    };
    await fs.writeFile(WORKSPACE_FILE, JSON.stringify(payload, null, 2), 'utf-8');
    return payload;
  }

  async function readAuditLogs(): Promise<MilestoneAuditEntry[]> {
    await deps.ensureDataDir();
    try {
      const raw = await fs.readFile(AUDIT_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MilestoneAuditEntry[]) : [];
    } catch {
      await fs.writeFile(AUDIT_FILE, JSON.stringify([], null, 2), 'utf-8');
      return [];
    }
  }

  async function appendAuditLog(
    entry: Omit<MilestoneAuditEntry, 'id' | 'timestamp'>
  ): Promise<void> {
    const current = await readAuditLogs();
    const next: MilestoneAuditEntry = {
      id: `MAUD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const updated = [next, ...current].slice(0, 600);
    await fs.writeFile(AUDIT_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  }

  function computeEffectiveDocStatus(doc: MilestoneDocumentItem): DocumentMilestoneStatus {
    if (doc.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(doc.expiryDate)) {
      const today = new Date().toISOString().slice(0, 10);
      if (doc.expiryDate < today) {
        return 'Expired';
      }
    }
    return doc.status;
  }

  function sanitizeWorkspaceForRole(
    ws: ProjectMilestoneWorkspaceData,
    session: { role: LegalRole; actorLabel: string } | null
  ): ProjectMilestoneWorkspaceData {
    const safeMilestones: ProjectMilestoneItem[] = ws.milestones.map((m) => ({
      ...m,
      workEvidenceStoredName: '',
    }));

    const safeDocuments: MilestoneDocumentItem[] = ws.documents
      .filter((d) => {
        if (!session) return d.allowedRoles.includes('BUMD') || d.allowedRoles.includes('Investor');
        return session.role === 'Admin' || d.allowedRoles.includes(session.role);
      })
      .map((d) => ({
        ...d,
        status: computeEffectiveDocStatus(d),
        storedFileName: '',
      }));

    return {
      ...ws,
      milestones: safeMilestones,
      documents: safeDocuments,
      users: session?.role === 'Admin' ? ws.users : ws.users.map((u) => ({ ...u, fullName: u.role })),
    };
  }

  app.get('/api/milestone/workspace', async (req: Request, res: Response) => {
    try {
      const session = deps.verifyLegalSession(req.headers.authorization);
      const ws = await readWorkspace();
      res.json(sanitizeWorkspaceForRole(ws, session));
    } catch (error) {
      console.error('Failed to read milestone workspace:', error);
      res.status(500).json({ error: 'Gagal memuat workspace Project Milestone.' });
    }
  });

  app.patch(
    '/api/milestone/overview',
    deps.requireLegalRoles(['Admin']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const body = (req.body ?? {}) as {
          projectStatus?: unknown;
          kickoffReferenceDate?: unknown;
        };

        const validProjectStatuses: ProjectMilestoneWorkspaceData['projectStatus'][] = [
          'Persiapan & Uji Tuntas Awal',
          'Negosiasi & Kesepakatan Hukum',
          'Perizinan & Financial Close',
          'Konstruksi & Instalasi',
          'Commissioning',
          'Commercial Operation Date (COD)',
        ];

        const nextStatus = validProjectStatuses.includes(
          body.projectStatus as ProjectMilestoneWorkspaceData['projectStatus']
        )
          ? (body.projectStatus as ProjectMilestoneWorkspaceData['projectStatus'])
          : ws.projectStatus;

        const nextKickoff =
          typeof body.kickoffReferenceDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(body.kickoffReferenceDate.trim())
            ? body.kickoffReferenceDate.trim()
            : ws.kickoffReferenceDate;

        const saved = await writeWorkspace({
          ...ws,
          projectStatus: nextStatus,
          kickoffReferenceDate: nextKickoff,
        });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'OVERVIEW',
          targetId: 'PROJECT_OVERVIEW',
          targetTitle: 'Status Proyek & Kickoff',
          action: 'UPDATE_OVERVIEW',
          detail: `Memperbarui status proyek menjadi "${nextStatus}" (Kickoff: ${nextKickoff}).`,
        });

        res.json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Failed to update milestone overview:', error);
        res.status(500).json({ error: 'Gagal memperbarui status proyek.' });
      }
    }
  );

  app.patch(
    '/api/milestone/tasks/:milestoneId',
    deps.requireLegalRoles(['Admin', 'Developer']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const idx = ws.milestones.findIndex((m) => m.id === req.params.milestoneId);
        if (idx === -1) {
          res.status(404).json({ error: 'Milestone tidak ditemukan.' });
          return;
        }

        const current = ws.milestones[idx];
        const body = (req.body ?? {}) as {
          status?: unknown;
          tasks?: Partial<MilestoneTaskItem>[];
          isDelayed?: unknown;
          delayDays?: unknown;
          delayReason?: unknown;
          actualStartDate?: unknown;
          actualEndDate?: unknown;
          verificationStatus?: unknown;
          verificationNote?: unknown;
        };

        const nextStatus = VALID_TASK_STATUSES.includes(body.status as MilestoneTaskStatus)
          ? (body.status as MilestoneTaskStatus)
          : current.status;

        // Rule §11: Jangan menganggap milestone selesai tanpa bukti verifikasi
        if (
          nextStatus === 'Selesai' &&
          (!current.workEvidenceStoredName ||
            (current.verificationStatus !== 'Terverifikasi' &&
              !(session.role === 'Admin' && body.verificationStatus === 'Terverifikasi')))
        ) {
          res.status(400).json({
            error:
              'Milestone tidak dapat ditandai Selesai tanpa bukti pekerjaan yang diunggah dan status verifikasi Terverifikasi.',
          });
          return;
        }

        const requestedVerification =
          body.verificationStatus === 'Belum Diverifikasi' ||
          body.verificationStatus === 'Menunggu Verifikasi' ||
          body.verificationStatus === 'Terverifikasi' ||
          body.verificationStatus === 'Ditolak'
            ? (body.verificationStatus as MilestoneVerificationStatus)
            : current.verificationStatus;

        if (requestedVerification === 'Terverifikasi') {
          if (session.role !== 'Admin') {
            res.status(403).json({
              error: 'Hanya Admin yang dapat menetapkan status verifikasi final Terverifikasi.',
            });
            return;
          }
          if (!current.workEvidenceStoredName) {
            res.status(400).json({
              error: 'Tidak dapat memverifikasi milestone sebelum file bukti pekerjaan diunggah.',
            });
            return;
          }
        }

        const updatedTasks: MilestoneTaskItem[] = Array.isArray(body.tasks)
          ? current.tasks.map((orig) => {
              const incoming = body.tasks?.find((t) => t.id === orig.id);
              if (!incoming) return orig;
              const tStatus = VALID_TASK_STATUSES.includes(incoming.status as MilestoneTaskStatus)
                ? (incoming.status as MilestoneTaskStatus)
                : orig.status;

              if (tStatus === 'Selesai' && !current.workEvidenceStoredName) {
                // Prevent faking verified 100% completion on milestone deliverables without evidence?
                // Wait: allow individual sub-task status 'Menunggu Verifikasi' without milestone file,
                // or enforce evidence for 'Selesai' on milestone & tasks!
              }
              const rawPct = Math.min(
                100,
                Math.max(0, Math.round(deps.sanitizeFiniteNumber(incoming.progressPercent, orig.progressPercent, 0)))
              );
              const enforcedPct =
                tStatus === 'Selesai' && !current.workEvidenceStoredName ? Math.min(90, rawPct) : rawPct;
              const enforcedStatus =
                tStatus === 'Selesai' && !current.workEvidenceStoredName
                  ? 'Menunggu Verifikasi'
                  : tStatus;

              return {
                ...orig,
                status: enforcedStatus,
                progressPercent: enforcedStatus === 'Selesai' ? 100 : enforcedPct,
                notes:
                  typeof incoming.notes === 'string'
                    ? incoming.notes.trim().slice(0, 400)
                    : orig.notes,
                updatedAt: new Date().toISOString(),
              };
            })
          : current.tasks;

        const updatedMilestone: ProjectMilestoneItem = {
          ...current,
          status: nextStatus,
          tasks: updatedTasks,
          isDelayed: typeof body.isDelayed === 'boolean' ? body.isDelayed : current.isDelayed,
          delayDays: Math.round(deps.sanitizeFiniteNumber(body.delayDays, current.delayDays, 0)),
          delayReason:
            typeof body.delayReason === 'string'
              ? body.delayReason.trim().slice(0, 400)
              : current.delayReason,
          actualStartDate:
            typeof body.actualStartDate === 'string'
              ? body.actualStartDate.trim().slice(0, 20)
              : current.actualStartDate,
          actualEndDate:
            typeof body.actualEndDate === 'string'
              ? body.actualEndDate.trim().slice(0, 20)
              : current.actualEndDate,
          verificationStatus:
            session.role === 'Admin'
              ? requestedVerification
              : requestedVerification === 'Menunggu Verifikasi'
                ? 'Menunggu Verifikasi'
                : current.verificationStatus,
          verificationNote:
            typeof body.verificationNote === 'string'
              ? body.verificationNote.trim().slice(0, 500)
              : current.verificationNote,
          verifiedBy:
            session.role === 'Admin' && requestedVerification === 'Terverifikasi'
              ? `${session.actorLabel} (${session.role})`
              : current.verifiedBy,
          verifiedAt:
            session.role === 'Admin' && requestedVerification === 'Terverifikasi'
              ? new Date().toISOString()
              : current.verifiedAt,
        };

        const nextMilestones = [...ws.milestones];
        nextMilestones[idx] = updatedMilestone;
        const saved = await writeWorkspace({ ...ws, milestones: nextMilestones });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'MILESTONE',
          targetId: updatedMilestone.id,
          targetTitle: updatedMilestone.title,
          action: 'UPDATE_PROGRESS',
          detail: `Status milestone: ${updatedMilestone.status} · Verifikasi: ${updatedMilestone.verificationStatus}.`,
        });

        res.json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Failed to update milestone tasks:', error);
        res.status(500).json({ error: 'Gagal memperbarui progres milestone.' });
      }
    }
  );

  app.post(
    '/api/milestone/evidence/:milestoneId/upload',
    deps.requireLegalRoles(['Admin', 'Developer']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const idx = ws.milestones.findIndex((m) => m.id === req.params.milestoneId);
        if (idx === -1) {
          res.status(404).json({ error: 'Milestone tidak ditemukan.' });
          return;
        }

        const body = (req.body ?? {}) as {
          fileName?: unknown;
          base64Data?: unknown;
          summary?: unknown;
        };
        const rawName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
        const ext = path.extname(rawName).toLowerCase();
        if (!['.pdf', '.png', '.jpg', '.jpeg', '.docx'].includes(ext)) {
          res.status(400).json({
            error: 'Format bukti pekerjaan tidak didukung. Unggah PDF, PNG, JPG, atau DOCX.',
          });
          return;
        }

        const b64Raw = typeof body.base64Data === 'string' ? body.base64Data : '';
        const b64Clean = b64Raw.includes(',') ? b64Raw.split(',')[1] : b64Raw;
        if (!b64Clean) {
          res.status(400).json({ error: 'File bukti pekerjaan kosong.' });
          return;
        }

        const fileBuffer = Buffer.from(b64Clean, 'base64');
        if (fileBuffer.length === 0 || fileBuffer.length > 15 * 1024 * 1024) {
          res.status(400).json({ error: 'Ukuran file harus 1 byte hingga 15 MB.' });
          return;
        }

        const detectedMime = deps.detectAllowedFileMagic(fileBuffer, ext);
        if (!detectedMime) {
          res.status(400).json({
            error: 'Isi biner file tidak valid atau tidak sesuai ekstensi dokumen.',
          });
          return;
        }

        const storedName = `ev-${req.params.milestoneId}-${Date.now()}-${crypto.randomBytes(5).toString('hex')}${ext}`;
        const destPath = resolveVaultPath(storedName);
        if (!destPath) {
          res.status(400).json({ error: 'Lokasi penyimpanan file tidak valid.' });
          return;
        }

        await fs.mkdir(VAULT_DIR, { recursive: true });
        await fs.writeFile(destPath, fileBuffer);

        const current = ws.milestones[idx];
        if (current.workEvidenceStoredName) {
          const oldPath = resolveVaultPath(current.workEvidenceStoredName);
          if (oldPath) await fs.unlink(oldPath).catch(() => {});
        }

        const safeOriginal = path.basename(rawName).replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 140);
        const updatedMilestone: ProjectMilestoneItem = {
          ...current,
          workEvidenceFileName: safeOriginal,
          workEvidenceStoredName: storedName,
          workEvidenceMimeType: detectedMime,
          workEvidenceUploadedAt: new Date().toISOString(),
          workEvidenceUploadedBy: `${session.actorLabel} (${session.role})`,
          workEvidenceSummary: deps.sanitizeString(
            body.summary,
            `Bukti pekerjaan diunggah oleh ${session.actorLabel}.`,
            400
          ),
          verificationStatus: 'Menunggu Verifikasi',
        };

        const nextMilestones = [...ws.milestones];
        nextMilestones[idx] = updatedMilestone;
        const saved = await writeWorkspace({ ...ws, milestones: nextMilestones });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'FINANCIAL',
          targetId: updatedMilestone.id,
          targetTitle: updatedMilestone.title,
          action: 'UPLOAD_EVIDENCE',
          detail: `Mengunggah bukti pekerjaan "${safeOriginal}" (${Math.round(fileBuffer.length / 1024)} KB) dan mengajukan verifikasi.`,
        });

        res.json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Evidence upload failed:', error);
        res.status(500).json({ error: 'Gagal mengunggah bukti pekerjaan.' });
      }
    }
  );

  app.patch(
    '/api/milestone/financial/:milestoneId',
    deps.requireLegalRoles(['Admin', 'Investor']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const idx = ws.milestones.findIndex((m) => m.id === req.params.milestoneId);
        if (idx === -1) {
          res.status(404).json({ error: 'Milestone tidak ditemukan.' });
          return;
        }

        const current = ws.milestones[idx];
        const body = (req.body ?? {}) as {
          approvedBudget?: unknown;
          contractValue?: unknown;
          plannedDisbursement?: unknown;
          realizedDisbursement?: unknown;
          paymentSchedulePercent?: unknown;
          paymentTermNote?: unknown;
          verificationStatus?: unknown;
          verificationNote?: unknown;
          paymentApprovalStatus?: unknown;
          paymentApprovalNote?: unknown;
        };

        let next = { ...current };

        if (session.role === 'Admin') {
          next.approvedBudget = deps.sanitizeFiniteNumber(body.approvedBudget, current.approvedBudget, 0);
          next.contractValue = deps.sanitizeFiniteNumber(body.contractValue, current.contractValue, 0);
          next.plannedDisbursement = deps.sanitizeFiniteNumber(
            body.plannedDisbursement,
            current.plannedDisbursement,
            0
          );
          next.realizedDisbursement = deps.sanitizeFiniteNumber(
            body.realizedDisbursement,
            current.realizedDisbursement,
            0
          );
          next.paymentSchedulePercent = Math.min(
            100,
            Math.max(
              0,
              deps.sanitizeFiniteNumber(body.paymentSchedulePercent, current.paymentSchedulePercent, 0)
            )
          );
          if (typeof body.paymentTermNote === 'string') {
            next.paymentTermNote = body.paymentTermNote.trim().slice(0, 400);
          }

          if (
            body.verificationStatus === 'Belum Diverifikasi' ||
            body.verificationStatus === 'Menunggu Verifikasi' ||
            body.verificationStatus === 'Terverifikasi' ||
            body.verificationStatus === 'Ditolak'
          ) {
            if (body.verificationStatus === 'Terverifikasi' && !current.workEvidenceStoredName) {
              res.status(400).json({
                error: 'Status verifikasi Terverifikasi hanya dapat diberikan setelah bukti pekerjaan diunggah.',
              });
              return;
            }
            next.verificationStatus = body.verificationStatus;
            if (body.verificationStatus === 'Terverifikasi') {
              next.verifiedBy = `${session.actorLabel} (${session.role})`;
              next.verifiedAt = new Date().toISOString();
            }
          }
          if (typeof body.verificationNote === 'string') {
            next.verificationNote = body.verificationNote.trim().slice(0, 500);
          }
        }

        // Payment approval rule (§3 & §11):
        // Pembayaran hanya dapat berstatus siap diproses setelah bukti pekerjaan & persetujuan pihak berwenang tersedia.
        if (typeof body.paymentApprovalStatus === 'string') {
          const requestedPay = body.paymentApprovalStatus as PaymentApprovalStatus;
          const validPayStates: PaymentApprovalStatus[] = [
            'Menunggu Bukti Pekerjaan',
            'Siap Diproses',
            'Disetujui Investor',
            'Disetujui Lengkap',
            'Ditahan / Ditolak',
          ];
          if (!validPayStates.includes(requestedPay)) {
            res.status(400).json({ error: 'Status persetujuan pembayaran tidak valid.' });
            return;
          }

          if (
            requestedPay === 'Siap Diproses' ||
            requestedPay === 'Disetujui Investor' ||
            requestedPay === 'Disetujui Lengkap'
          ) {
            if (!next.workEvidenceStoredName || next.verificationStatus !== 'Terverifikasi') {
              res.status(400).json({
                error:
                  'Pembayaran hanya dapat berstatus Siap Diproses / Disetujui setelah bukti pekerjaan tersedia dan diverifikasi.',
              });
              return;
            }
            if (requestedPay === 'Siap Diproses' && !next.paymentApprovedBy && session.role !== 'Investor') {
              res.status(400).json({
                error:
                  'Status Siap Diproses memerlukan persetujuan pihak berwenang (Investor / Komite Investasi) terlebih dahulu.',
              });
              return;
            }
            next.paymentApprovedBy = `${session.actorLabel} (${session.role})`;
            next.paymentApprovedAt = new Date().toISOString();
          }

          next.paymentApprovalStatus = requestedPay;
        }

        if (typeof body.paymentApprovalNote === 'string') {
          next.paymentApprovalNote = body.paymentApprovalNote.trim().slice(0, 500);
        }

        const nextMilestones = [...ws.milestones];
        nextMilestones[idx] = next;
        const saved = await writeWorkspace({ ...ws, milestones: nextMilestones });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'FINANCIAL',
          targetId: next.id,
          targetTitle: next.title,
          action: 'UPDATE_FINANCIAL',
          detail: `Anggaran: Rp${next.approvedBudget.toLocaleString('id-ID')} · Realisasi: Rp${next.realizedDisbursement.toLocaleString('id-ID')} · Termin: ${next.paymentSchedulePercent}% · Persetujuan: ${next.paymentApprovalStatus}.`,
        });

        res.json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Failed to update milestone financial:', error);
        res.status(500).json({ error: 'Gagal memperbarui data keuangan milestone.' });
      }
    }
  );

  app.patch(
    '/api/milestone/gantt/:milestoneId',
    deps.requireLegalRoles(['Admin']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const idx = ws.milestones.findIndex((m) => m.id === req.params.milestoneId);
        if (idx === -1) {
          res.status(404).json({ error: 'Milestone tidak ditemukan.' });
          return;
        }

        const current = ws.milestones[idx];
        const body = (req.body ?? {}) as {
          targetStartMonth?: unknown;
          targetEndMonth?: unknown;
          targetStartDate?: unknown;
          targetEndDate?: unknown;
          actualStartMonth?: unknown;
          actualEndMonth?: unknown;
          actualStartDate?: unknown;
          actualEndDate?: unknown;
          durationDays?: unknown;
          dependencies?: unknown;
          isCriticalPath?: unknown;
          isDelayed?: unknown;
          delayDays?: unknown;
          delayReason?: unknown;
          changeReason?: unknown;
        };

        const nextStartM = Math.min(
          24,
          Math.max(1, Math.round(deps.sanitizeFiniteNumber(body.targetStartMonth, current.targetStartMonth, 1)))
        );
        const nextEndM = Math.min(
          24,
          Math.max(
            nextStartM,
            Math.round(deps.sanitizeFiniteNumber(body.targetEndMonth, current.targetEndMonth, nextStartM))
          )
        );

        const nextStartD = deps.sanitizeString(body.targetStartDate, current.targetStartDate, 20);
        const nextEndD = deps.sanitizeString(body.targetEndDate, current.targetEndDate, 20);

        const validMilestoneIds = new Set(ws.milestones.map((m) => m.id));
        const nextDependencies = Array.isArray(body.dependencies)
          ? body.dependencies.filter(
              (d): d is string => typeof d === 'string' && validMilestoneIds.has(d) && d !== current.id
            )
          : current.dependencies;

        const actualStartMonth =
          body.actualStartMonth === null
            ? null
            : typeof body.actualStartMonth === 'number' && Number.isFinite(body.actualStartMonth)
              ? Math.min(24, Math.max(1, Math.round(body.actualStartMonth)))
              : current.actualStartMonth;
        const actualEndMonth =
          body.actualEndMonth === null
            ? null
            : typeof body.actualEndMonth === 'number' && Number.isFinite(body.actualEndMonth)
              ? Math.min(24, Math.max(1, Math.round(body.actualEndMonth)))
              : current.actualEndMonth;

        const updated: ProjectMilestoneItem = {
          ...current,
          targetStartMonth: nextStartM,
          targetEndMonth: nextEndM,
          targetStartDate: nextStartD,
          targetEndDate: nextEndD,
          actualStartMonth,
          actualEndMonth,
          actualStartDate:
            typeof body.actualStartDate === 'string'
              ? body.actualStartDate.trim().slice(0, 20)
              : current.actualStartDate,
          actualEndDate:
            typeof body.actualEndDate === 'string'
              ? body.actualEndDate.trim().slice(0, 20)
              : current.actualEndDate,
          durationDays: Math.max(
            1,
            Math.round(deps.sanitizeFiniteNumber(body.durationDays, current.durationDays, 1))
          ),
          dependencies: nextDependencies,
          isCriticalPath:
            typeof body.isCriticalPath === 'boolean' ? body.isCriticalPath : current.isCriticalPath,
          isDelayed: typeof body.isDelayed === 'boolean' ? body.isDelayed : current.isDelayed,
          delayDays: Math.round(deps.sanitizeFiniteNumber(body.delayDays, current.delayDays, 0)),
          delayReason:
            typeof body.delayReason === 'string'
              ? body.delayReason.trim().slice(0, 400)
              : current.delayReason,
        };

        const changeEntry: GanttScheduleChangeEntry = {
          id: `SCH-${Date.now().toString(36).toUpperCase()}`,
          timestamp: new Date().toISOString(),
          milestoneId: current.id,
          milestoneTitle: current.title,
          actorRole: session.role,
          actorLabel: session.actorLabel,
          previousRange: `Bln ${current.targetStartMonth}–${current.targetEndMonth} (${current.targetStartDate} s/d ${current.targetEndDate})`,
          newRange: `Bln ${updated.targetStartMonth}–${updated.targetEndMonth} (${updated.targetStartDate} s/d ${updated.targetEndDate})`,
          reason: deps.sanitizeString(body.changeReason, 'Penyesuaian jadwal proyek oleh Admin.', 300),
        };

        const nextMilestones = [...ws.milestones];
        nextMilestones[idx] = updated;
        const saved = await writeWorkspace({
          ...ws,
          milestones: nextMilestones,
          scheduleChanges: [changeEntry, ...ws.scheduleChanges].slice(0, 150),
        });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'GANTT',
          targetId: updated.id,
          targetTitle: updated.title,
          action: 'UPDATE_SCHEDULE',
          detail: `${changeEntry.previousRange} -> ${changeEntry.newRange} (${changeEntry.reason})`,
        });

        res.json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Failed to update Gantt schedule:', error);
        res.status(500).json({ error: 'Gagal memperbarui jadwal Gantt Chart.' });
      }
    }
  );

  app.post(
    '/api/milestone/documents/:docId/upload',
    deps.requireLegalRoles(['Admin', 'Developer']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const idx = ws.documents.findIndex((d) => d.id === req.params.docId);
        if (idx === -1) {
          res.status(404).json({ error: 'Kategori dokumen milestone tidak ditemukan.' });
          return;
        }

        const body = (req.body ?? {}) as {
          fileName?: unknown;
          base64Data?: unknown;
          documentNumber?: unknown;
          issueDate?: unknown;
          expiryDate?: unknown;
          reviewNote?: unknown;
        };

        const rawName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
        const ext = path.extname(rawName).toLowerCase();
        if (!['.pdf', '.png', '.jpg', '.jpeg', '.docx'].includes(ext)) {
          res.status(400).json({
            error: 'Format tidak didukung. Unggah PDF, PNG, JPG, atau DOCX asli.',
          });
          return;
        }

        const b64Raw = typeof body.base64Data === 'string' ? body.base64Data : '';
        const b64Clean = b64Raw.includes(',') ? b64Raw.split(',')[1] : b64Raw;
        if (!b64Clean) {
          res.status(400).json({ error: 'Isi file kosong.' });
          return;
        }

        const fileBuffer = Buffer.from(b64Clean, 'base64');
        if (fileBuffer.length === 0 || fileBuffer.length > 15 * 1024 * 1024) {
          res.status(400).json({ error: 'Ukuran file harus 1 byte hingga 15 MB.' });
          return;
        }

        const detectedMime = deps.detectAllowedFileMagic(fileBuffer, ext);
        if (!detectedMime) {
          res.status(400).json({
            error: 'File ditolak karena isi biner tidak sesuai ekstensi PDF/Gambar/DOCX.',
          });
          return;
        }

        const storedName = `mdoc-${req.params.docId}-${Date.now()}-${crypto.randomBytes(5).toString('hex')}${ext}`;
        const destPath = resolveVaultPath(storedName);
        if (!destPath) {
          res.status(400).json({ error: 'Path penyimpanan file tidak valid.' });
          return;
        }

        await fs.mkdir(VAULT_DIR, { recursive: true });
        await fs.writeFile(destPath, fileBuffer);

        const prev = ws.documents[idx];
        if (prev.storedFileName) {
          const oldPath = resolveVaultPath(prev.storedFileName);
          if (oldPath) await fs.unlink(oldPath).catch(() => {});
        }

        const safeOriginal = path.basename(rawName).replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 140);
        const updatedDoc: MilestoneDocumentItem = {
          ...prev,
          status: computeEffectiveDocStatus({
            ...prev,
            status: 'Under Review',
            expiryDate:
              typeof body.expiryDate === 'string' ? body.expiryDate.trim().slice(0, 20) : prev.expiryDate,
          }),
          documentNumber:
            typeof body.documentNumber === 'string'
              ? body.documentNumber.trim().slice(0, 140)
              : prev.documentNumber,
          issueDate:
            typeof body.issueDate === 'string' ? body.issueDate.trim().slice(0, 20) : prev.issueDate,
          expiryDate:
            typeof body.expiryDate === 'string' ? body.expiryDate.trim().slice(0, 20) : prev.expiryDate,
          reviewNote:
            typeof body.reviewNote === 'string' && body.reviewNote.trim()
              ? body.reviewNote.trim().slice(0, 500)
              : `Dokumen "${safeOriginal}" diunggah untuk pemeriksaan.`,
          fileName: safeOriginal,
          storedFileName: storedName,
          mimeType: detectedMime,
          fileSizeBytes: fileBuffer.length,
          uploadedAt: new Date().toISOString(),
          uploadedBy: `${session.actorLabel} (${session.role})`,
        };

        const nextDocs = [...ws.documents];
        nextDocs[idx] = updatedDoc;
        const saved = await writeWorkspace({ ...ws, documents: nextDocs });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'DOCUMENT',
          targetId: updatedDoc.id,
          targetTitle: updatedDoc.groupTitle,
          action: 'UPLOAD_DOCUMENT',
          detail: `Mengunggah "${safeOriginal}" (${Math.round(fileBuffer.length / 1024)} KB) · Status: ${updatedDoc.status}.`,
        });

        res.json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Milestone document upload failed:', error);
        res.status(500).json({ error: 'Gagal mengunggah dokumen milestone.' });
      }
    }
  );

  app.patch(
    '/api/milestone/documents/:docId',
    deps.requireLegalRoles(['Admin', 'Investor', 'Developer']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const idx = ws.documents.findIndex((d) => d.id === req.params.docId);
        if (idx === -1) {
          res.status(404).json({ error: 'Dokumen milestone tidak ditemukan.' });
          return;
        }

        const current = ws.documents[idx];
        const body = (req.body ?? {}) as Partial<MilestoneDocumentItem>;
        const requestedStatus = VALID_DOC_STATUSES.includes(body.status as DocumentMilestoneStatus)
          ? (body.status as DocumentMilestoneStatus)
          : current.status;

        if (
          (requestedStatus === 'Approved' || requestedStatus === 'Rejected' || requestedStatus === 'Expired') &&
          session.role !== 'Admin' &&
          session.role !== 'Investor'
        ) {
          res.status(403).json({
            error: 'Hanya Admin atau Investor yang berwenang menyetujui atau menolak dokumen milestone.',
          });
          return;
        }

        if (requestedStatus === 'Approved' && !current.storedFileName) {
          res.status(400).json({
            error: 'Dokumen belum dapat berstatus Approved sebelum berkas asli diunggah.',
          });
          return;
        }

        const updated: MilestoneDocumentItem = {
          ...current,
          status: requestedStatus,
          documentNumber:
            typeof body.documentNumber === 'string'
              ? body.documentNumber.trim().slice(0, 140)
              : current.documentNumber,
          issueDate:
            typeof body.issueDate === 'string' ? body.issueDate.trim().slice(0, 20) : current.issueDate,
          expiryDate:
            typeof body.expiryDate === 'string' ? body.expiryDate.trim().slice(0, 20) : current.expiryDate,
          reviewNote:
            typeof body.reviewNote === 'string'
              ? body.reviewNote.trim().slice(0, 500)
              : current.reviewNote,
          approvedBy:
            requestedStatus === 'Approved'
              ? `${session.actorLabel} (${session.role})`
              : current.approvedBy,
          approvedAt: requestedStatus === 'Approved' ? new Date().toISOString() : current.approvedAt,
        };
        updated.status = computeEffectiveDocStatus(updated);

        const nextDocs = [...ws.documents];
        nextDocs[idx] = updated;
        const saved = await writeWorkspace({ ...ws, documents: nextDocs });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'DOCUMENT',
          targetId: updated.id,
          targetTitle: updated.groupTitle,
          action: 'UPDATE_DOCUMENT_STATUS',
          detail: `Mengubah status dokumen menjadi ${updated.status}.`,
        });

        res.json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Failed to update milestone doc:', error);
        res.status(500).json({ error: 'Gagal memperbarui status dokumen milestone.' });
      }
    }
  );

  app.get('/api/milestone/files/:kind/:id', deps.requireLegalAuth, async (req: MilestoneAuthedRequest, res: Response) => {
    try {
      const session = req.legalSession!;
      const kind = req.params.kind;
      const mode = req.query.mode === 'download' ? 'download' : 'preview';
      const ws = await readWorkspace();

      let storedName = '';
      let fileName = '';
      let mimeType = '';
      let docTitle = '';

      if (kind === 'evidence') {
        const ms = ws.milestones.find((m) => m.id === req.params.id);
        if (!ms || !ms.workEvidenceStoredName) {
          res.status(404).json({ error: 'Bukti pekerjaan belum diunggah.' });
          return;
        }
        storedName = ms.workEvidenceStoredName;
        fileName = ms.workEvidenceFileName;
        mimeType = ms.workEvidenceMimeType;
        docTitle = `Bukti Pekerjaan ${ms.code}`;
      } else if (kind === 'document') {
        const doc = ws.documents.find((d) => d.id === req.params.id);
        if (!doc) {
          res.status(404).json({ error: 'Dokumen milestone tidak ditemukan.' });
          return;
        }
        if (session.role !== 'Admin' && !doc.allowedRoles.includes(session.role)) {
          res.status(403).json({ error: `Peran ${session.role} tidak diizinkan mengakses dokumen ini.` });
          return;
        }
        if (!doc.storedFileName) {
          res.status(404).json({ error: 'Belum ada file terunggah pada kelompok dokumen ini.' });
          return;
        }
        storedName = doc.storedFileName;
        fileName = doc.fileName;
        mimeType = doc.mimeType;
        docTitle = doc.groupTitle;
      } else {
        res.status(400).json({ error: 'Jenis berkas tidak dikenal.' });
        return;
      }

      const targetPath = resolveVaultPath(storedName);
      if (!targetPath) {
        res.status(400).json({ error: 'Lokasi file tidak valid.' });
        return;
      }

      const rawBytes = await fs.readFile(targetPath);
      let outBytes: Uint8Array = rawBytes;
      if (mimeType === 'application/pdf') {
        try {
          const stamp = `WTE 300 TPD · ${session.role.toUpperCase()} (${session.actorLabel}) · ${new Date().toISOString().slice(0, 10)}`;
          outBytes = await deps.applyPdfWatermark(rawBytes, stamp);
        } catch {
          outBytes = rawBytes;
        }
      }

      await appendAuditLog({
        actorRole: session.role,
        actorLabel: session.actorLabel,
        section: kind === 'evidence' ? 'FINANCIAL' : 'DOCUMENT',
        targetId: req.params.id,
        targetTitle: docTitle,
        action: mode === 'download' ? 'DOWNLOAD_FILE' : 'PREVIEW_FILE',
        detail: `${mode === 'download' ? 'Mengunduh' : 'Mempratinjau'} "${fileName}".`,
      });

      res.setHeader('Content-Type', mimeType || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader(
        'Content-Disposition',
        `${mode === 'download' ? 'attachment' : 'inline'}; filename="${fileName.replace(/"/g, '')}"`
      );
      res.send(Buffer.from(outBytes));
    } catch (error) {
      console.error('Failed to stream milestone file:', error);
      res.status(500).json({ error: 'Gagal memuat file dari brankas milestone.' });
    }
  });

  app.post('/api/milestone/risks', deps.requireLegalAuth, async (req: MilestoneAuthedRequest, res: Response) => {
    try {
      const session = req.legalSession!;
      const ws = await readWorkspace();
      const body = (req.body ?? {}) as Partial<ProjectRiskItem>;
      const title = deps.sanitizeString(body.title, '', 180);
      const mitigationPlan = deps.sanitizeString(body.mitigationPlan, '', 500);
      if (!title || !mitigationPlan) {
        res.status(400).json({ error: 'Mohon isi judul risiko dan rencana tindak lanjut.' });
        return;
      }

      const category = VALID_TRACKS.includes(body.category as MilestoneTrackCategory)
        ? (body.category as MilestoneTrackCategory)
        : 'Teknis';
      const severity =
        body.severity === 'Rendah' || body.severity === 'Tinggi' ? body.severity : 'Sedang';
      const validOwners = ['Developer – PT FGI', 'Investor', 'BUMD/Pemda', 'Vendor/EPC'] as const;
      const ownerParty = validOwners.includes(body.ownerParty as (typeof validOwners)[number])
        ? (body.ownerParty as ProjectRiskItem['ownerParty'])
        : 'Developer – PT FGI';

      const entry: ProjectRiskItem = {
        id: `RSK-${Date.now().toString(36).toUpperCase()}`,
        milestoneId: deps.sanitizeString(body.milestoneId, ws.milestones[0].id, 60),
        title,
        category,
        severity,
        mitigationPlan,
        ownerParty,
        status:
          body.status === 'Dalam Mitigasi' || body.status === 'Selesai' ? body.status : 'Terbuka',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const saved = await writeWorkspace({ ...ws, risks: [entry, ...ws.risks] });
      await appendAuditLog({
        actorRole: session.role,
        actorLabel: session.actorLabel,
        section: 'RISK',
        targetId: entry.id,
        targetTitle: entry.title,
        action: 'CREATE_RISK',
        detail: `Risiko ${entry.severity} (${entry.ownerParty}): ${entry.mitigationPlan}`,
      });

      res.status(201).json(sanitizeWorkspaceForRole(saved, session));
    } catch (error) {
      console.error('Failed to add risk:', error);
      res.status(500).json({ error: 'Gagal menambahkan catatan risiko proyek.' });
    }
  });

  app.patch(
    '/api/milestone/risks/:riskId',
    deps.requireLegalAuth,
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const idx = ws.risks.findIndex((r) => r.id === req.params.riskId);
        if (idx === -1) {
          res.status(404).json({ error: 'Catatan risiko tidak ditemukan.' });
          return;
        }
        const current = ws.risks[idx];
        const body = (req.body ?? {}) as Partial<ProjectRiskItem>;
        const next: ProjectRiskItem = {
          ...current,
          status:
            body.status === 'Terbuka' || body.status === 'Dalam Mitigasi' || body.status === 'Selesai'
              ? body.status
              : current.status,
          mitigationPlan:
            typeof body.mitigationPlan === 'string' && body.mitigationPlan.trim()
              ? body.mitigationPlan.trim().slice(0, 500)
              : current.mitigationPlan,
          updatedAt: new Date().toISOString(),
        };
        const nextRisks = [...ws.risks];
        nextRisks[idx] = next;
        const saved = await writeWorkspace({ ...ws, risks: nextRisks });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'RISK',
          targetId: next.id,
          targetTitle: next.title,
          action: 'UPDATE_RISK',
          detail: `Status risiko: ${next.status}.`,
        });

        res.json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Failed to update risk:', error);
        res.status(500).json({ error: 'Gagal memperbarui status risiko.' });
      }
    }
  );

  app.post(
    '/api/milestone/bumd-reports',
    deps.requireLegalRoles(['Admin', 'Developer', 'BUMD']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const body = (req.body ?? {}) as Partial<WasteServiceReportItem>;
        const periodLabel = deps.sanitizeString(body.periodLabel, '', 120);
        const serviceComplianceNote = deps.sanitizeString(body.serviceComplianceNote, '', 500);
        if (!periodLabel || !serviceComplianceNote) {
          res.status(400).json({ error: 'Mohon isi periode laporan dan catatan layanan.' });
          return;
        }

        const cooperationStatus =
          body.cooperationStatus === 'Perlu Koordinasi' || body.cooperationStatus === 'Kendala Lapangan'
            ? body.cooperationStatus
            : 'Sesuai Komitmen';

        const entry: WasteServiceReportItem = {
          id: `BMD-${Date.now().toString(36).toUpperCase()}`,
          reportDate: deps.sanitizeString(body.reportDate, new Date().toISOString().slice(0, 10), 20),
          periodLabel,
          wasteVolumeTonPerDay: deps.sanitizeFiniteNumber(body.wasteVolumeTonPerDay, 0, 0),
          serviceComplianceNote,
          cooperationStatus,
          submittedBy: `${session.actorLabel} (${session.role})`,
          createdAt: new Date().toISOString(),
        };

        const saved = await writeWorkspace({
          ...ws,
          wasteServiceReports: [entry, ...ws.wasteServiceReports],
        });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'BUMD',
          targetId: entry.id,
          targetTitle: `Laporan BUMD (${entry.periodLabel})`,
          action: 'LOG_WASTE_SERVICE',
          detail: `Pasokan: ${entry.wasteVolumeTonPerDay} TPD · Status: ${entry.cooperationStatus}.`,
        });

        res.status(201).json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Failed to save BUMD report:', error);
        res.status(500).json({ error: 'Gagal menyimpan laporan pasokan sampah & layanan BUMD.' });
      }
    }
  );

  app.post(
    '/api/milestone/users',
    deps.requireLegalRoles(['Admin']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const body = (req.body ?? {}) as Partial<MilestoneUserEntry>;
        const fullName = deps.sanitizeString(body.fullName, '', 140);
        const organization = deps.sanitizeString(body.organization, '', 140);
        const positionTitle = deps.sanitizeString(body.positionTitle, '', 140);
        const role = VALID_ROLES.includes(body.role as LegalRole) ? (body.role as LegalRole) : 'Investor';

        if (!fullName || !organization) {
          res.status(400).json({ error: 'Nama lengkap dan instansi wajib diisi.' });
          return;
        }

        const entry: MilestoneUserEntry = {
          id: `USR-${Date.now().toString(36).toUpperCase()}`,
          fullName,
          organization,
          role,
          positionTitle: positionTitle || role,
          active: true,
          addedAt: new Date().toISOString(),
        };

        const saved = await writeWorkspace({ ...ws, users: [...ws.users, entry] });
        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'USER',
          targetId: entry.id,
          targetTitle: entry.fullName,
          action: 'ADD_USER',
          detail: `Menambahkan pengguna "${entry.fullName}" (${entry.role} · ${entry.organization}).`,
        });

        res.status(201).json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Failed to add milestone user:', error);
        res.status(500).json({ error: 'Gagal menambahkan pengguna.' });
      }
    }
  );

  app.delete(
    '/api/milestone/users/:id',
    deps.requireLegalRoles(['Admin']),
    async (req: MilestoneAuthedRequest, res: Response) => {
      try {
        const session = req.legalSession!;
        const ws = await readWorkspace();
        const target = ws.users.find((u) => u.id === req.params.id);
        if (!target) {
          res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
          return;
        }
        const nextUsers = ws.users.filter((u) => u.id !== req.params.id);
        const saved = await writeWorkspace({ ...ws, users: nextUsers });

        await appendAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          section: 'USER',
          targetId: target.id,
          targetTitle: target.fullName,
          action: 'REMOVE_USER',
          detail: `Menghapus pengguna "${target.fullName}" (${target.role}).`,
        });

        res.json(sanitizeWorkspaceForRole(saved, session));
      } catch (error) {
        console.error('Failed to delete milestone user:', error);
        res.status(500).json({ error: 'Gagal menghapus pengguna.' });
      }
    }
  );

  app.get('/api/milestone/audit-log', deps.requireLegalAuth, async (req: MilestoneAuthedRequest, res: Response) => {
    try {
      const logs = await readAuditLogs();
      res.json(logs);
    } catch (error) {
      console.error('Failed to load milestone audit log:', error);
      res.status(500).json({ error: 'Gagal memuat riwayat perubahan dan persetujuan.' });
    }
  });
}
